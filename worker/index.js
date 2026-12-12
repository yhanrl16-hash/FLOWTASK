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

/** Provider diagnostics deliberately omit raw page content, URLs, tokens and session IDs. */
export function browserDiagnostic(response,body,exception,elapsed,mode){
 const status=response?.status??null;
 const errors=Array.isArray(body?.errors)?body.errors:[];
 const raw=[...errors.map(x=>String(x?.message??'')),String(exception?.message??'')].join(' ').slice(0,4000);
 let category='unknown';
 if(/browser time limit exceeded|daily (?:browser |time )?limit|browser.?hours.*(?:exceeded|limit)/i.test(raw))category='daily_browser_quota';
 else if(/concurren|too many (?:active |open )?browsers/i.test(raw))category='concurrent_browser_limit';
 else if(/rate limit|too many requests|acquisition/i.test(raw))category='acquisition_rate';
 else if(/syntaxerror|unexpected (?:identifier|token)|(?:failed|unable) to compile|is not defined/i.test(raw))category='script_compile_or_reference';
 else if(/timeout|timed out/i.test(raw)||status===408)category='script_timeout';
 else if(/target.*(?:closed|not found)|session.*(?:closed|not found|expired)/i.test(raw)||status===404||status===410)category='session_expired';
 else if(status===429)category='browser_limit_unspecified';
 else if(status===400||status===413)category='invalid_script_request';
 else if(status===401||status===403)category='provider_access_denied';
 else if(status===422)category='script_execution_error';
 else if(status>=500)category='provider_unavailable';
 else if(exception)category='binding_exception';
 else if(status===200&&body?.success!==true)category='invalid_response';
 else if(status===200)category='success';
 const code=errors.map(x=>x?.code).filter(x=>typeof x==='number'||(typeof x==='string'&&/^\d{1,9}$/.test(x))).slice(0,5);
 const locations=errors.map(x=>String(x?.detail??'').match(/(?:line|linha)\s+(\d+)[,\s]+(?:column|coluna)\s+(\d+)/i)).filter(Boolean).map(x=>({line:Number(x[1]),column:Number(x[2])})).slice(0,3);
 const identifier=raw.match(/(?:Unexpected identifier\s+['"]([A-Za-z_$][\w$]{0,59})['"]|(?:ReferenceError:\s*)?([A-Za-z_$][\w$]{0,59}) is not defined)/i);
 const header=response?.headers?.get('Retry-After');
 const seconds=header&&/^\d+$/.test(header)?Number(header):header?Math.max(0,Math.ceil((Date.parse(header)-Date.now())/1000)):null;
 const used=response?.headers?.get('X-Browser-Ms-Used');
 return {status,category,mode,elapsedMs:Math.max(0,elapsed),providerCodes:code,...(locations.length?{locations}:{}),...(identifier?{identifier:identifier[1]||identifier[2]}:{}),retryAfterSeconds:Number.isFinite(seconds)?seconds:null,browserMsUsed:used&&/^\d+$/.test(used)?Number(used):null};
}
export function quotaDelay(diag,attempt,now=Date.now()){
 const retry=Math.max(0,(diag.retryAfterSeconds||0)*1000);
 if(diag.category==='daily_browser_quota'){
  const date=new Date(now);date.setUTCHours(24,0,5,0);
  return Math.max(retry,date.getTime()-now);
 }
 return Math.max(retry,Math.min(15*60_000,60_000*2**Math.max(0,attempt-1)));
}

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
  if(action==='health')return json({ok:true,version:'cloud-2',protocol:1});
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
    const session=meta.sessionId;meta.sessionId=null;meta.targetId=null;delete meta.nextRetryAt;
    meta.phase='cancelled';stage(meta,meta.ccis[meta.index],'Cancelamento solicitado; dados preservados.');
    await this.save(meta);await this.storage.deleteAlarm();
    return this.running?null:session;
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
   stage(meta,ccis[0],'Lote iniciado. Consulta em nuvem, com reutilização da sessão remota.');
   await this.save(meta);await this.storage.setAlarm(Date.now()+1000);
   return json({ok:true,id:meta.id});
  });
 }
 async alarm(){
  if(this.running){await this.storage.setAlarm(Date.now()+150000);return;}
  this.running=true;
  let meta,cci,session,target,closeAfter=null;
  try{
   meta=await this.ctx.blockConcurrencyWhile(async()=>{
    const m=await this.load();if(!m||!ACTIVE.has(m.phase))return null;
    const current=m.ccis[m.index];
    if(!current){closeAfter=m.sessionId;await this.finish(m);return null;}
    // Recover the exact checkpoint after a lost invocation, never skip an unprocessed CCI.
    await this.storage.setAlarm(Date.now()+150000);
    m.phase='running';
    delete m.nextRetryAt;
    stage(m,current,m.step==='extract'?'Abrindo extrato e extraindo débitos':m.sessionId?'Recarregando portal na sessão existente':'Adquirindo navegador remoto e pesquisando CCI');
    await this.save(m);return m;
   });
   if(!meta)return;
   cci=meta.ccis[meta.index];session=meta.sessionId;target=meta.targetId;
   if(meta.step==='extract'&&(!session||!target)){
    await this.ctx.blockConcurrencyWhile(async()=>{
     const latest=await this.load();if(!latest||latest.id!==meta.id||!ACTIVE.has(latest.phase))return;
     latest.step='select';latest.sessionId=null;latest.targetId=null;
     stage(latest,cci,'Checkpoint sem sessão válida: reiniciando somente o CCI atual.');
     await this.save(latest);await this.storage.setAlarm(Date.now()+1000);
    });closeAfter=session;return;
   }
   let response,body,data,exception;
   const started=Date.now(),mode=session?'reuse':'acquire';
   try{
    const opts=session?{library:'playwright',timeout:85000,sessionId:session,...(target?{targetId:target}:{})}:{library:'playwright',timeout:85000,keepAlive:60000};
    response=await this.env.FLOWTRIBUTOS_BROWSER.script(buildScript(meta.step,cci),opts);
    session=response.headers.get('cf-browser-session-id')||session;
    target=response.headers.get('cf-browser-target-id')||target;
    body=await response.json().catch(()=>null);
    if(response.ok&&body?.success===true&&body.result&&typeof body.result==='object')data=body.result;
   }catch(e){exception=e;}
   const diag=browserDiagnostic(response,body,exception,Date.now()-started,mode);
   await this.ctx.blockConcurrencyWhile(async()=>{
    const latest=await this.load();
    if(!latest||latest.id!==meta.id||!ACTIVE.has(latest.phase)){closeAfter=session;return;}
    meta=latest;meta.internalFailures=0;
    append(meta,[event(cci,'Retorno Browser Run: '+(diag.status??'sem HTTP')+' / '+diag.category,diag)]);
    if(!data&&diag.status===429){
     closeAfter=session;meta.sessionId=null;meta.targetId=null;meta.step='select';
     meta.quotaWaits=(meta.quotaWaits||0)+1;
     if(diag.category==='daily_browser_quota'){
      // Daily exhaustion is not an invalid property. Wait for the next UTC day.
      const delay=quotaDelay(diag,meta.quotaWaits);
      meta.phase='waiting';meta.nextRetryAt=new Date(Date.now()+delay).toISOString();
      stage(meta,cci,'Cota diária do Browser Run esgotada. Aguardando reinício da cota UTC.');
      await this.save(meta);await this.storage.setAlarm(Date.now()+delay);return;
     }
     if(meta.quotaWaits>5){meta.phase='paused';stage(meta,cci,'Limite persistente do Browser Run; relatório preservado.');await this.save(meta);await this.storage.deleteAlarm();return;}
     const delay=quotaDelay(diag,meta.quotaWaits);meta.phase='waiting';meta.nextRetryAt=new Date(Date.now()+delay).toISOString();
     stage(meta,cci,'Limite do Browser Run ('+diag.category+'); próxima tentativa em '+Math.ceil(delay/1000)+' s.');
     await this.save(meta);await this.storage.setAlarm(Date.now()+delay);return;
    }
    // Invalid scripts/parameters or denied provider access are global failures, not debts or empty properties.
    if(!data&&['invalid_script_request','script_compile_or_reference','provider_access_denied'].includes(diag.category)){
     closeAfter=session;meta.sessionId=null;meta.targetId=null;meta.phase='paused';
     stage(meta,cci,'Falha de configuração/código do Browser Run ('+diag.category+'). Lote preservado.');
     await this.save(meta);await this.storage.deleteAlarm();return;
    }
    if(!data&&diag.category==='session_expired'){
     closeAfter=session;session=null;target=null;
    }
    if(!data)data={state:'error',message:'Falha técnica: '+diag.category+(diag.status?' (HTTP '+diag.status+')':'')};
    meta.quotaWaits=0;this.addScriptLogs(meta,cci,data);
    if(data.state==='blocked'){
     closeAfter=session;meta.sessionId=null;meta.targetId=null;
     await this.record(meta,cci,{...data,state:'blocked'});meta.phase='paused';stage(meta,cci,'Acesso restrito ou CAPTCHA no portal. Automação interrompida sem contornar proteção.');
     await this.save(meta);await this.storage.deleteAlarm();return;
    }
    // An existing browser can navigate/reload safely. No cross-user sharing or concurrent scripts.
    if(session&&target){meta.sessionId=session;meta.targetId=target;}
    else {closeAfter=session||closeAfter;meta.sessionId=null;meta.targetId=null;}
    if(meta.step==='select'&&data.state==='selected'&&meta.sessionId&&meta.targetId){
     await this.record(meta,cci,data);meta.step='extract';
     stage(meta,cci,'Cadastro salvo; abrindo extrato na mesma sessão.');
     await this.save(meta);await this.storage.setAlarm(Date.now()+1000);return;
    }
    if(!['not_found','no_debts','partial','complete','error'].includes(data.state))data={...data,state:'error',message:'Resposta incompleta do navegador'};
    const row=await this.record(meta,cci,data);
    const retryable=row.state==='error'||(row.state==='partial'&&!row.debts.length);
    if(retryable&&meta.attempt<1){
     meta.attempt++;meta.step='select';meta.phase='recovering';
     const delay=meta.sessionId?3000:25000;
     stage(meta,cci,'Falha: '+clean(data.message||row.state,160)+'. '+(meta.sessionId?'Recarregando a sessão existente.':'Aguardando 25 s antes de adquirir novo navegador.'));
     await this.save(meta);await this.storage.setAlarm(Date.now()+delay);return;
    }
    meta.processed++;if(['not_found','no_debts','complete'].includes(row.state))meta.confirmed++;
    meta.index++;meta.attempt=0;meta.step='select';
    if(meta.index>=meta.ccis.length){closeAfter=meta.sessionId||closeAfter;await this.finish(meta);return;}
    stage(meta,cci,'Resultado salvo ('+row.state+'). Avançando para o próximo CCI.');
    await this.save(meta);await this.storage.setAlarm(Date.now()+(meta.sessionId?1000:25000));
   });
  }catch(e){
   // Recover after storage/runtime failure; do not keep a possibly invalid remote session.
   closeAfter=session||closeAfter;
   try{await this.ctx.blockConcurrencyWhile(async()=>{
    const latest=await this.load();if(latest&&ACTIVE.has(latest.phase)){
     latest.sessionId=null;latest.targetId=null;latest.step='select';latest.phase='recovering';latest.internalFailures=(latest.internalFailures||0)+1;
     stage(latest,cci,'Falha interna no controlador; checkpoint preservado.');
     if(latest.internalFailures>=3){latest.phase='paused';await this.save(latest);await this.storage.deleteAlarm();}
     else{await this.save(latest);await this.storage.setAlarm(Date.now()+25000);}
    }
   });}catch{/* Existing watchdog remains if storage becomes unavailable. */}
  }finally{try{if(closeAfter)await this.close(closeAfter);}finally{this.running=false;}}
 }
 addScriptLogs(meta,cci,data){
  const logs=(Array.isArray(data.logs)?data.logs:[]).slice(0,60).map(x=>({...event(cci,x.message,x.details),...(typeof x.at==='string'&&Number.isFinite(Date.parse(x.at))?{at:new Date(x.at).toISOString()}:{})}));
  data.logs=logs;append(meta,logs);
 }
 async finish(meta){meta.phase=meta.confirmed===meta.ccis.length?'complete':'incomplete';meta.sessionId=null;meta.targetId=null;delete meta.nextRetryAt;stage(meta,'','FIM DO LOTE: intervalo percorrido, sessão encerrada. Confira leituras parciais e falhas no relatório.');await this.save(meta);await this.storage.deleteAlarm();}
}
