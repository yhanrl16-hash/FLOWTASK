import { buildScript, parseRange } from './flowtributos-portal.js';
import firebaseConfig from '../firebase-applet-config.json' with { type: 'json' };

const API='/api/flowtributos/';
const ACTIVE=new Set(['starting','running','recovering','waiting']);
const POLICY='2026-10-22-01';
const json=(body,status=200)=>Response.json(body,{status,headers:{'Cache-Control':'no-store','X-Content-Type-Options':'nosniff'}});
const error=(message,status)=>json({ok:false,error:message},status);
const clean=(v,max=160)=>String(v??'').replace(/[\x00-\x1f\x7f]/g,' ').slice(0,max);
const FIELDS=['CCI','CCP','Inscrição imobiliária','Quadra','Lote','Bairro','Logradouro','Número','Complemento','Edifício','CEP','Endereço'];
const SUMMARY=['Total débito','Total a pagar','Total descontos'];
const DEBT=['DUAM','Exercício','Receita','Parcela','Vencimento','Processo em execução','Valor débito','Desconto'];
const select=(obj,keys)=>Object.fromEntries(keys.filter(k=>typeof obj?.[k]==='string').map(k=>[k,clean(obj[k])]));
function event(cci,message,details){return {at:new Date().toISOString(),cci,message:clean(message,240),...(details?{details}:{})};}
function append(meta,events){meta.logs=[...(meta.logs||[]),...events].slice(-120);}
function stage(meta,cci,message){meta.message=message;append(meta,[event(cci,message)]);}
function verifiedUid(token){
 try{
  const base=token.split('.')[1].replace(/-/g,'+').replace(/_/g,'/');
  const claims=JSON.parse(new TextDecoder().decode(Uint8Array.from(atob(base.padEnd(Math.ceil(base.length/4)*4,'=')),c=>c.charCodeAt(0))));
  // These claims are NOT trusted until Firestore validates this same bearer token.
  if(claims.aud!==firebaseConfig.projectId||claims.iss!=='https://securetoken.google.com/'+firebaseConfig.projectId||!claims.email_verified||claims.ft_password_change_required===true||!claims.exp||claims.exp<=Date.now()/1000||!claims.sub||!claims.email||!(/^[A-Za-z0-9_-]{1,128}$/).test(claims.sub))return null;
  return claims;
 }catch{return null;}
}
export async function authorize(request,fetcher=fetch){
 const token=request.headers.get('Authorization')?.match(/^Bearer ([A-Za-z0-9._-]+)$/)?.[1];
 if(!token||token.length>8192)return null;
 const claims=verifiedUid(token);if(!claims)return null;
 const base='https://firestore.googleapis.com/v1/projects/'+encodeURIComponent(firebaseConfig.projectId)+'/databases/(default)/documents/';
 const read=async path=>{
  const r=await fetcher(base+path,{headers:{Authorization:'Bearer '+token},signal:AbortSignal.timeout(12000)});
  if(!r.ok)return null;return (await r.json()).fields||null;
 };
 // Firebase Security Rules authenticate the bearer; verify role, department, and policy server-side.
 const member=await read('flowtaskAccounts/'+encodeURIComponent(claims.sub));
 if(!member||member.id?.stringValue!==claims.sub||member.email?.stringValue!==claims.email.toLowerCase()||member.active?.booleanValue!==true||member.role?.stringValue!=='Administrador')return null;
 const department=member.departmentId?.stringValue;if(!department)return null;
 const [dept,policy]=await Promise.all([read('flowtaskDepartments/'+encodeURIComponent(department)),read('flowtaskPolicyAcceptances/'+encodeURIComponent(claims.sub+'_'+POLICY))]);
 if(dept?.active?.booleanValue!==true||policy?.uid?.stringValue!==claims.sub||policy?.policyVersion?.stringValue!==POLICY)return null;
 return claims.sub;
}

export default {
 async fetch(request,env){
  const url=new URL(request.url);
  if(!url.pathname.startsWith(API))return env.ASSETS.fetch(request);
  const action=url.pathname.slice(API.length);
  if(!['health','start','progress','report','cancel'].includes(action))return error('Operação desconhecida.',404);
  if(request.method!==(['start','cancel'].includes(action)?'POST':'GET'))return error('Método não permitido.',405);
  if(request.headers.get('Origin')&&request.headers.get('Origin')!==url.origin)return error('Origem não permitida.',403);
  let uid;try{uid=await authorize(request);}catch{return error('Não foi possível validar a sessão Firebase.',503);}
  if(!uid)return error('Acesso restrito a administradores ativos com aceite vigente.',403);
  if(!env.FLOWTRIBUTOS_JOBS||typeof env.FLOWTRIBUTOS_BROWSER?.script!=='function')return error('Motor em nuvem não configurado no Cloudflare.',503);
  if(action==='health')return json({ok:true,version:'cloud-1',protocol:1});
  let payload={};
  if(action==='start'){
   if(Number(request.headers.get('Content-Length')||0)>4096)return error('Requisição muito grande.',413);
   try{const body=await request.text();if(body.length>4096)return error('Requisição muito grande.',413);payload=JSON.parse(body);}catch{return error('JSON inválido.',400);}
   if(!parseRange(payload?.cci).length||payload?.authorized!==true)return error('Informe um CCI/intervalo válido e confirme a consulta autorizada.',400);
  }
  const stub=env.FLOWTRIBUTOS_JOBS.get(env.FLOWTRIBUTOS_JOBS.idFromName(uid));
  return stub.fetch('https://internal/'+action,{method:request.method,...(request.method==='POST'?{body:JSON.stringify(payload)}:{})});
 }
};

export class FlowTributosJob {
 constructor(ctx,env){this.ctx=ctx;this.env=env;this.running=false;}
 get storage(){return this.ctx.storage;}
 async load(){return this.storage.get('meta');}
 async save(meta){await this.storage.put('meta',meta);}
 async close(id){if(!id)return;try{await this.env.FLOWTRIBUTOS_BROWSER.closeSession(id);}catch{/* Session expires on its own after idle timeout. */}}
 async record(meta,cci,data){
  const key='record:'+cci,old=await this.storage.get(key)||{cci,property:{CCI:cci},summary:{},debts:[],logs:[]};
  const property={...old.property,...select(data.property,FIELDS),CCI:cci};
  const summary={...old.summary,...select(data.summary,SUMMARY)};
  const incoming=Array.isArray(data.debts)?data.debts.map(d=>select(d,DEBT)):[];
  let debts=incoming.length?incoming:old.debts;let truncated=false;
  // Bound each record below the Durable Object per-value limit; explicitly mark truncation.
  if(debts.length>300){debts=debts.slice(0,300);truncated=true;}
  while(JSON.stringify(debts).length>55000){debts=debts.slice(0,Math.floor(debts.length*.8));truncated=true;}
  const logs=[...old.logs,...(data.logs||[])].slice(-80);
  const row={cci,state:truncated?'partial':data.state,stage:meta.step,property,summary,debts,logs,total:summary['Total a pagar']||'',message:clean(data.message||'',240)+(truncated?' Limite de armazenamento: relatório parcial.':''),attempts:meta.attempt+1,updatedAt:new Date().toISOString()};
  await this.storage.put(key,row);
  return row;
 }
 async view(meta,all=false){
  if(!meta)return {phase:'idle',requested:0,processed:0,confirmed:0,records:[],logs:[]};
  const {sessionId,targetId,ccis,...publicMeta}=meta;
  const from=all?0:Math.max(0,meta.index-29),to=all?ccis.length:Math.min(ccis.length,meta.index+1);
  const keys=ccis.slice(from,to).map(x=>'record:'+x);
  const records=keys.length?[...(await this.storage.get(keys)).values()]:[];
  return {...publicMeta,requested:ccis.length,current:ACTIVE.has(meta.phase)?ccis[meta.index]||'':'',records,...(all?{ccis}:{}),logs:all?records.flatMap(r=>r.logs||[]).concat(meta.logs||[]):meta.logs};
 }
 async fetch(request){
  const action=new URL(request.url).pathname.slice(1);
  if(action==='progress'||action==='report')return json({ok:true,data:await this.view(await this.load(),action==='report')});
  if(action==='cancel'){
   const sessionToClose=await this.ctx.blockConcurrencyWhile(async()=>{
    const meta=await this.load();
    if(!meta||!ACTIVE.has(meta.phase))return null;
    meta.phase='cancelled';stage(meta,meta.ccis[meta.index],'Cancelamento solicitado; dados preservados.');
    await this.save(meta);await this.storage.deleteAlarm();
    return this.running?null:meta.sessionId;
   });
   await this.close(sessionToClose);
   return json({ok:true});
  }
  if(action!=='start')return error('Operação desconhecida.',404);
  const payload=await request.json(),ccis=parseRange(payload.cci);
  if(!ccis.length||payload.authorized!==true)return error('Intervalo inválido.',400);
  return this.ctx.blockConcurrencyWhile(async()=>{
   const old=await this.load();
   if(this.running||(old&&ACTIVE.has(old.phase)))return error('Uma consulta já está em execução.',409);
   if(old&&!payload.replace)return error('Confirme a substituição do último lote após exportá-lo.',409);
   if(old)await this.storage.deleteAll();
   const meta={id:crypto.randomUUID(),ccis,index:0,processed:0,confirmed:0,phase:'starting',step:'select',attempt:0,quotaWaits:0,logs:[],createdAt:new Date().toISOString(),sessionId:null,targetId:null};
   stage(meta,ccis[0],'Lote iniciado. Consulta em nuvem, sem extensão.');
   await this.save(meta);await this.storage.setAlarm(Date.now()+1000);
   return json({ok:true,id:meta.id});
  });
 }
 async alarm(){
  if(this.running){await this.storage.setAlarm(Date.now()+150000);return;}
  this.running=true;
  let meta,cci,session;
  try{
   meta=await this.ctx.blockConcurrencyWhile(async()=>{
    const m=await this.load();if(!m||!ACTIVE.has(m.phase))return null;
    const current=m.ccis[m.index];if(!current){await this.finish(m);return null;}
    // Persistent watchdog: a lost invocation leaves an alarm and the current checkpoint.
    await this.storage.setAlarm(Date.now()+150000);
    m.phase='running';stage(m,current,m.step==='select'?'Abrindo nova página e pesquisando CCI':'Abrindo extrato e extraindo débitos');await this.save(m);
    return m;
   });
   if(!meta)return;
   cci=meta.ccis[meta.index];session=meta.sessionId;
   let response,data;
   try{
    const opts=meta.step==='select'?{library:'playwright',timeout:85000,keepAlive:60000}:{library:'playwright',timeout:60000,sessionId:session,targetId:meta.targetId};
    response=await this.env.FLOWTRIBUTOS_BROWSER.script(buildScript(meta.step,cci),opts);
    session=response.headers.get('cf-browser-session-id')||session;
    const body=await response.json().catch(()=>null);
    if(response.ok&&body?.success===true&&body.result&&typeof body.result==='object')data=body.result;
   }catch{/* network or runtime failure handled below */}
   // Never hold the object concurrency gate across a Browser Run request.
   if(data&&meta.step==='select'&&data.state==='selected'&&session&&response?.headers.get('cf-browser-target-id')){
    const accepted=await this.ctx.blockConcurrencyWhile(async()=>{
     const latest=await this.load();if(!latest||latest.id!==meta.id||!ACTIVE.has(latest.phase))return false;
     meta=latest;meta.quotaWaits=0;meta.internalFailures=0;
     this.addScriptLogs(meta,cci,data);
     await this.record(meta,cci,data);
     meta.sessionId=session;meta.targetId=response.headers.get('cf-browser-target-id');meta.step='extract';
     stage(meta,cci,'Cadastro salvo; próximo passo: abrir extrato.');await this.save(meta);await this.storage.setAlarm(Date.now()+1000);return true;
    });
    if(!accepted)await this.close(session);
    return;
   }
   await this.close(session);
   await this.ctx.blockConcurrencyWhile(async()=>{
    const latest=await this.load();if(!latest||latest.id!==meta.id||!ACTIVE.has(latest.phase))return;
    meta=latest;meta.sessionId=null;meta.targetId=null;meta.internalFailures=0;
    if(!data&&response?.status===429){
     meta.quotaWaits=(meta.quotaWaits||0)+1;
     if(meta.quotaWaits>5){meta.phase='paused';stage(meta,cci,'Limite do Browser Run persistente. Consulte a cota antes de iniciar outro lote.');await this.save(meta);await this.storage.deleteAlarm();return;}
     const seconds=Number(response.headers.get('Retry-After'));const delay=Math.max(60000,Number.isFinite(seconds)?seconds*1000:0);
     meta.phase='waiting';meta.step='select';stage(meta,cci,'Limite do Browser Run; aguardando liberação.');await this.save(meta);await this.storage.setAlarm(Date.now()+delay);return;
    }
    if(!data)data={state:'error',message:'Falha técnica do navegador remoto'+(response?' (HTTP '+response.status+')':'')};
    meta.quotaWaits=0;this.addScriptLogs(meta,cci,data);
    if(data.state==='blocked'||[401,403].includes(response?.status)){
     await this.record(meta,cci,{...data,state:'blocked'});meta.phase='paused';stage(meta,cci,'Acesso restrito ou CAPTCHA. Automação interrompida sem contornar proteção.');await this.save(meta);await this.storage.deleteAlarm();return;
    }
    if(!['not_found','no_debts','partial','complete','error'].includes(data.state))data={...data,state:'error',message:'Resposta incompleta do navegador'};
    const row=await this.record(meta,cci,data);
    const retryable=row.state==='error'||(row.state==='partial'&&!row.debts.length);
    if(retryable&&meta.attempt<1){
     meta.attempt++;meta.step='select';meta.phase='recovering';stage(meta,cci,'Falha ou grade vazia não confirmada: nova consulta em página limpa.');await this.save(meta);await this.storage.setAlarm(Date.now()+10000);return;
    }
    meta.processed++;if(['not_found','no_debts','complete'].includes(row.state))meta.confirmed++;
    meta.index++;meta.attempt=0;meta.step='select';
    stage(meta,cci,'Resultado salvo ('+row.state+'). Próxima consulta em nova página.');
    if(meta.index>=meta.ccis.length){await this.finish(meta);return;}
    await this.save(meta);await this.storage.setAlarm(Date.now()+5000);
   });
  }catch{
   // Watchdog recovers the same checkpoint, not a blindly incremented CCI.
   try{await this.close(session);await this.ctx.blockConcurrencyWhile(async()=>{const latest=await this.load();if(latest&&ACTIVE.has(latest.phase)){latest.sessionId=null;latest.targetId=null;latest.step='select';latest.phase='recovering';latest.internalFailures=(latest.internalFailures||0)+1;stage(latest,cci,'Falha interna; checkpoint preservado.');if(latest.internalFailures>=3){latest.phase='paused';await this.save(latest);await this.storage.deleteAlarm();}else{await this.save(latest);await this.storage.setAlarm(Date.now()+15000);}}});}catch{/* Existing watchdog alarm remains if storage becomes unavailable. */}
  }finally{this.running=false;}
 }
 addScriptLogs(meta,cci,data){
  const logs=(Array.isArray(data.logs)?data.logs:[]).slice(0,60).map(x=>({...event(cci,x.message,x.details),...(typeof x.at==='string'&&Number.isFinite(Date.parse(x.at))?{at:new Date(x.at).toISOString()}:{})}));
  data.logs=logs;append(meta,logs);
 }
 async finish(meta){meta.phase=meta.confirmed===meta.ccis.length?'complete':'incomplete';stage(meta,'','Intervalo percorrido. Confira leituras parciais e falhas no relatório.');await this.save(meta);await this.storage.deleteAlarm();}
}
