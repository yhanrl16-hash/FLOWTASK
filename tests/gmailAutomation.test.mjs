import {createHash} from 'node:crypto';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {readFileSync} from 'node:fs';
import {gmailCode} from '../scripts/build-gmail.mjs';
const script=gmailCode();
assert.doesNotMatch(script,/\b[0-9]+n\b|\?\.|\?\?/, "Evitar sintaxe moderna incompatível com o editor do Apps Script");
assert.doesNotMatch(script,/api.resend.com|RESEND_API_KEY|cloudfunctions.net/);
assert.match(readFileSync('firestore.rules','utf8'),/match \/flowtaskGmail\/\{key\}[\s\S]*?allow get: if admin\(\)/);
const db=new Map(), sent=[],props=new Map();
const sender='demo@example.org';
let remaining=100,triggers=0,recipient=sender;
const value=x=>typeof x==='object'?{mapValue:pack(x)}:typeof x==='boolean'?{booleanValue:x}:typeof x==='number'?{integerValue:String(x)}:{stringValue:x};
function pack(x){return {fields:Object.fromEntries(Object.entries(x).map(([k,v])=>[k,value(v)]))};}
function set(path,x,version='v1'){db.set(path,{...pack(x),updateTime:version});}
const cfg={enabled:false,hour:0,routes:{10:{to:'a@example.org',cc:'b@example.org',bcc:'c@example.org'}}};
const payload=JSON.stringify(cfg);
set('/flowtaskGmail/config',{sender,owner:'abc',enabled:false,payload});
set('/flowtaskAccounts/abc',{active:true,email:sender,role:'Administrador',departmentId:'d'});
set('/flowtaskDepartments/d',{active:true});
const date=new Date(Date.parse(new Date().toLocaleDateString('sv-SE',{timeZone:'America/Araguaina'}))+864000000).toISOString().slice(0,10);
const task={category:'Acordo Jurídico',processNumber:'FT',currentStageId:'stage-2',agreementData:{netAmountToReceive:150,installmentsCount:1,firstDueDate:date}};
set('/flowtaskProcesses/one',{task});
const extract=url=>url.split('/documents')[1];
function fetch(url,options){
  assert.match(url,/^https:\/\/firestore.googleapis.com\//);
  if(url.includes('/flowtaskPolicyAcceptances/')) return response({});
  const path=extract(url),body=options.payload&&JSON.parse(options.payload);
  if(path===':runQuery')return response([{document:{name:'root/documents/flowtaskProcesses/one',...pack({task})}}]);
  if(path===':commit'){
    for(const w of body.writes){
      if(w.delete){assert.equal(db.get(extract(w.delete)).updateTime,w.currentDocument.updateTime);db.delete(extract(w.delete));}
      else{const target=extract(w.update.name);assert(!db.has(target));db.set(target,w.update);}
    }
    return response({});
  }
  if(options.method==='patch') db.set(path,body);
  return response(db.get(path));
}
function response(obj){return {getResponseCode:()=>obj?200:404,getContentText:()=>JSON.stringify(obj)};}
const trigger={timeBased(){return this;},everyMinutes(n){assert.equal(n,1);return this;},create(){triggers++;}};
function sendMime({raw},account){
  assert.equal(account,'me');
  const mime=Buffer.from(raw,'base64url').toString();
  const [headers,plain,rich]=mime.split('--ft_alt_2026');
  assert.match(plain,/text\/plain/);
  assert.match(rich,/text\/html/);
  const body=plain.split('\r\n\r\n')[1];
  const html=Buffer.from(rich.split('\r\n\r\n')[1],'base64').toString();
  assert.match(html,/Planilha do Zoho Mail/);
  assert.equal(html.match(/flowtask/gi).length,1);
  assert.match(html,/© \d{4} Yhan Lopes/);
  const h=Object.fromEntries(headers.replace(/\r\n /g,'').split('\r\n').map(s=>s.split(': ')));
  const decode=s=>s.replace(/=\?UTF-8\?B\?([^?]+)\?=/g,(_,v)=>Buffer.from(v,'base64').toString());
  assert.equal(decode(h.From),'FLOWTASK | Não Responda <flowtask.admin@gmail.com>');
  assert.equal(h['Reply-To'],'flowtask.admin+respostas-flowtask@gmail.com');
  assert.ok(Buffer.from(body,'base64').toString().includes('FLOWTASK | Sistema de Gestão de Processos\nFIX Urbanismo'));
  assert.equal(Buffer.from(body,'base64').toString().split('Esta é uma mensagem automática. Por favor, não responda a este e-mail.').length,2);
  assert.match(html,/^<div[^>]*><strong>Prezados,/);
  if(decode(h.Subject).startsWith('[TESTE]')&&!html.includes('DEMO-001')){
    assert.match(decode(h.Subject),/^\[TESTE\]/);
    assert.equal(h.to,'only@example.org');
    assert.equal(h.cc,undefined);
    assert.equal(h.bcc,undefined);
  }else{
  assert.equal(h.to,'a@example.org');
  assert.equal(h.cc,'b@example.org');
  assert.equal(h.bcc,'c@example.org');
  }
  assert.doesNotMatch(decode(h.Subject),/flowtask/i);
  assert.match(decode(h.Subject),/EXTREMA IMPORTÂNCIA/);
  sent.push({subject:decode(h.Subject),body:Buffer.from(body,'base64').toString(),bcc:h.bcc});
  return {id:'ok'};
}
const ctx=vm.createContext({
  Gmail:{Users:{Messages:{send:sendMime}}},
  BigInt:undefined,
  Session:{getEffectiveUser:()=>({getEmail:()=>recipient})},
  ScriptApp:{getOAuthToken:()=>'',getProjectTriggers:()=>[],newTrigger:()=>trigger},
  UrlFetchApp:{fetch},MailApp:{getRemainingDailyQuota:()=>remaining},
  Utilities:{Charset:{UTF_8:'utf8'},base64Encode:s=>Buffer.from(s).toString('base64'),base64EncodeWebSafe:s=>Buffer.from(s).toString('base64url'),computeDigest:(_,s,charset)=>createHash('sha256').update(s,charset??'latin1').digest(),DigestAlgorithm:{}},
  PropertiesService:{getScriptProperties:()=>({getProperty:k=>props.get(k),setProperty:(k,v)=>props.set(k,v),deleteProperty:k=>props.delete(k)})},
  LockService:{getScriptLock:()=>({tryLock:()=>true,releaseLock(){}})}
});
vm.runInContext(script,ctx);
ctx.instalarFlowtask();
assert.equal(triggers,1);
assert.equal(sent.length,0);
set('/flowtaskGmail/test',{sender,id:'example',payload,day:10,at:new Date().toISOString()});
ctx.verificarFlowtask();
ctx.verificarFlowtask();
assert.equal(sent.length,1);
assert.match(sent[0].subject,/TESTE/);
assert.equal(sent[0].bcc,'c@example.org');
set('/flowtaskGmail/config',{sender,owner:'abc',enabled:true,payload},'v2');
remaining=2;
assert.throws(()=>ctx.verificarFlowtask(),/Cota/);
assert.equal(sent.length,1);
remaining=100;
set('/flowtaskProcesses/one',{task:{...task,paymentProcessNumber:'PG-1'}});
ctx.verificarFlowtask();
assert.equal(sent.length,1);
set('/flowtaskProcesses/one',{task});
set('/flowtaskGmail/config',{sender,owner:'abc',enabled:true,payload},'v3');
ctx.verificarFlowtask();
props.clear();
ctx.verificarFlowtask();
assert.equal(sent.length,2);
assert.doesNotMatch(sent[1].subject,/TESTE/);
const nowDay=new Date().toLocaleDateString('sv-SE',{timeZone:'America/Araguaina'});
const dayPlus=n=>new Date(Date.parse(nowDay)+n*86400000).toISOString().slice(0,10);
const entry=(name,n,patch={})=>{
 const data={...task,processNumber:name,agreementData:{...task.agreementData,firstDueDate:dayPlus(n)},...patch};
 const path='/flowtaskProcesses/'+name;
 set(path,{task:data});
 return {document:{name:'root/documents'+path,...pack({task:data})}};
};
let found=[entry('today',0),entry('seven',7,{loteamento:'Jardim',quadra:'04',lote:'02',sublote:'B'}),entry('other',7),entry('late',-1),entry('future',11),entry('registered',6,{paymentProcessNumber:'PG-3'}),entry('ten',10)];
ctx.UrlFetchApp.fetch=(url,o)=>extract(url)===':runQuery'?response(found):fetch(url,o);
set('/flowtaskGmail/config',{sender,owner:'abc',enabled:true,payload},'v4');
ctx.verificarFlowtask();
assert.equal(sent.length,3);
assert.match(sent[2].body,/Imóvel: Jardim • Quadra 04 • Lote 02 • Sublote B/);
assert.match(sent[2].subject,/4 pagamentos/);
assert.ok(sent[2].body.indexOf('today')<sent[2].body.indexOf('seven'));
assert.doesNotMatch(sent[2].body,/late|future|registered/);
assert.equal(sent[2].body.match(/Planilha do Zoho Mail/g).length,1);
props.clear();
ctx.verificarFlowtask();
assert.equal(sent.length,3);
found=[entry('fresh',2),entry('notConfirmed',3),entry('changed',4)];
entry('changed',4,{paymentProcessNumber:'PG-9'});
const browserHash=key=>createHash('sha256').update(new TextEncoder().encode(JSON.stringify(key))).digest('base64url');
const manualKey=d=>browserHash([d.document.name,'applicant:1',d.document.fields.task.mapValue.fields.agreementData.mapValue.fields.firstDueDate.stringValue,10]);
set('/flowtaskGmail/config',{sender,owner:'abc',enabled:false,payload},'v5');
set('/flowtaskGmail/test',{sender,id:'manual-01',day:10,at:new Date().toISOString(),payload:JSON.stringify({mode:'manual',today:nowDay,keys:[manualKey(found[0]),manualKey(found[2])],config:payload})});
ctx.verificarFlowtask();
ctx.verificarFlowtask();
assert.equal(sent.length,4);
assert.match(sent[3].body,/fresh/);
assert.doesNotMatch(sent[3].body,/notConfirmed|changed/);
assert.ok(!db.has('/flowtaskGmail/test'));
const timed={...cfg,enabled:true,frequency:'once',hour:8,minute:37,startDate:nowDay};
const setTime=(t)=>{ctx.Date=class extends Date{constructor(...args){super(...(args.length?args:[nowDay+'T'+t+':00-03:00']));}}};
found=[entry('clock',3)];
set('/flowtaskGmail/config',{sender,owner:'abc',enabled:true,payload:JSON.stringify(timed)},'v6');
setTime('08:36');ctx.verificarFlowtask();assert.equal(sent.length,4);
setTime('08:37');ctx.verificarFlowtask();assert.equal(sent.length,5);
setTime('08:38');ctx.verificarFlowtask();assert.equal(sent.length,5);
found=[entry('later',2)];
set('/flowtaskGmail/config',{sender,owner:'abc',enabled:true,payload:JSON.stringify({...timed,startDate:dayPlus(-1)})},'v7');
ctx.verificarFlowtask();assert.equal(sent.length,5);
ctx.Date=Date;
const realPayload=JSON.stringify({...cfg,enabled:false});
set('/flowtaskGmail/config',{sender,owner:'abc',enabled:false,payload:realPayload},'v8');
const testReal=(ids,code)=>{
 const selection=ids.map(([id,days])=>({id,hash:browserHash([id,'applicant:1',dayPlus(days),15000,'1/1','Restituição do requerente','',id,'','','Quadra não informada • Lote não informado'])}));
 set('/flowtaskGmail/test',{sender,id:'real-'+code,day:10,at:new Date().toISOString(),payload:JSON.stringify({mode:'real-test',to:'only@example.org',today:nowDay,config:realPayload,filter:{min:0,max:null,approval:'pending'},selection})});
};
entry('distant',32);entry('near',6);
testReal([['near',6],['distant',32]],'one');
ctx.verificarFlowtask();
ctx.verificarFlowtask();
assert.equal(sent.length,6);
assert.match(sent[5].subject,/^\[TESTE\]/);
assert.match(sent[5].body,/distant/);
assert.match(sent[5].body,/near/);
assert.match(sent[5].body,/^Prezados,[\s\S]*Foram identificadas 2 primeiras parcelas/);
assert.doesNotMatch(sent[5].body,/próximos 10 dias|Simulação|TESTE/);
assert.equal(db.has('/flowtaskGmail/test'),false);
testReal([['near',6],['distant',32]],'two');
entry('distant',32,{paymentProcessNumber:'PG-1'});
ctx.verificarFlowtask();
assert.equal(sent.length,6);
assert.equal(db.has('/flowtaskGmail/test'),false);
const cancelled=db.get('/flowtaskGmail/status/history/test-real-two').fields;
assert.match(cancelled.status.stringValue,/Item 2.*sem parcela apta/);
assert.deepEqual(JSON.parse(cancelled.route.stringValue),{to:['only@example.org'],cc:[],bcc:[]});
testReal([['near',6]],'three');
entry('near',6,{clientName:'José'});
ctx.verificarFlowtask();
assert.equal(sent.length,6);
assert.match(db.get('/flowtaskGmail/status/history/test-real-three').fields.status.stringValue,/dados alterados/);
found=[entry('near',6)];
set('/flowtaskGmail/config',{sender,owner:'abc',enabled:true,payload},'v9');
ctx.verificarFlowtask();
assert.equal(sent.length,7);
assert.doesNotMatch(sent[6].subject,/TESTE/);
// Envio oficial por seleção, sem depender da agenda ou de uma reserva anterior.
set('/flowtaskGmail/config',{sender,owner:'abc',enabled:false,payload:realPayload},'v10');
found=[entry('advance',25),entry('overdue',-2),entry('near',6),entry('outside',30),entry('paid',18),entry('altered',19)];
entry('paid',18,{paymentProcessNumber:'PG-7'});
entry('altered',19,{quadra:'09',lote:'11'});
const selectedKey=(index,days)=>{
 const name=found[index].document.name;
 return browserHash([name,'applicant:1',dayPlus(days),15000,'1/1','Restituição do requerente',false,name.split('/').pop(),null,null,'Quadra não informada • Lote não informado']);
};
const enqueue=(id,keys)=>set('/flowtaskGmail/test',{sender,id:'manual-'+id,day:10,at:new Date().toISOString(),payload:JSON.stringify({mode:'manual',selected:true,today:nowDay,keys,config:realPayload})});
enqueue('picked',[selectedKey(0,25),selectedKey(1,-2),selectedKey(2,6),selectedKey(4,18),selectedKey(5,19)]);
ctx.verificarFlowtask();
ctx.verificarFlowtask();
assert.equal(sent.length,8);
assert.match(sent[7].subject,/3 pagamentos/);
assert.doesNotMatch(sent[7].subject,/TESTE/);
assert.match(sent[7].body,/Faltam 25 dias/);
assert.match(sent[7].body,/Vencido há 2 dias/);
assert.match(sent[7].body,/Faltam 6 dias/);
assert.doesNotMatch(sent[7].body,/outside|paid|altered/);
assert.ok(!db.has('/flowtaskGmail/status/history/'+manualKey(found[0])));
enqueue('again',[selectedKey(0,25)]);
ctx.verificarFlowtask();
assert.equal(sent.length,9);
assert.match(sent[8].body,/advance/);
assert.doesNotMatch(sent[8].body,/overdue|near/);
props.clear();
recipient='outra@example.org';
assert.throws(()=>ctx.verificarFlowtask(),/conta Google/);

// A agenda por seleção deve ignorar o limite de 10 dias sem incluir vizinhos.
recipient=sender;
found=[entry('escolhida',16),entry('foraDaLista',2),entry('comPagamento',16),entry('mudou',16)];
const planId='f32be4fa-0101-45e2-bc12-783ed5355431';
const plan={...timed,frequency:'selected-once',schedule:{id:planId,keys:[selectedKey(0,16),selectedKey(2,16),selectedKey(3,16)]}};
entry('comPagamento',16,{paymentProcessNumber:'PG-88'});
entry('mudou',16,{quadra:'22'});
const configurePlan=(data,version)=>set('/flowtaskGmail/config',{sender,owner:'abc',enabled:true,payload:JSON.stringify(data)},version);
configurePlan({...plan,startDate:dayPlus(1)},'v11');
setTime('08:38');ctx.verificarFlowtask();assert.equal(sent.length,9);
configurePlan(plan,'v12');
setTime('08:36');ctx.verificarFlowtask();assert.equal(sent.length,9);
setTime('08:37');ctx.verificarFlowtask();assert.equal(sent.length,10);
assert.match(sent[9].body,/escolhida/);
assert.match(sent[9].body,/Faltam 16 dias/);
assert.doesNotMatch(sent[9].body,/foraDaLista|comPagamento|mudou/);
assert.match(db.get('/flowtaskGmail/status/history/scheduled-'+planId).fields.status.stringValue,/1 de 3/);
assert.equal(db.get('/flowtaskGmail/status').fields.scheduledSelection.integerValue,'1');
props.delete('done');
setTime('08:38');ctx.verificarFlowtask();assert.equal(sent.length,10);
configurePlan({...plan,schedule:{...plan.schedule,keys:[]}},'v13');
assert.throws(()=>ctx.verificarFlowtask(),/Selecione/);
assert.equal(sent.length,10);
