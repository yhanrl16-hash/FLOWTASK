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
const trigger={timeBased(){return this;},everyMinutes(n){assert.equal(n,5);return this;},create(){triggers++;}};
const ctx=vm.createContext({
  BigInt:undefined,
  Session:{getEffectiveUser:()=>({getEmail:()=>recipient})},
  ScriptApp:{getOAuthToken:()=>'',getProjectTriggers:()=>[],newTrigger:()=>trigger},
  UrlFetchApp:{fetch},MailApp:{getRemainingDailyQuota:()=>remaining,sendEmail:m=>sent.push(m)},
  Utilities:{base64EncodeWebSafe:()=> 'unique',computeDigest:()=>[],DigestAlgorithm:{}},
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
const year = new Date().toLocaleDateString('pt-BR',{timeZone:'America/Araguaina',year:'numeric'});
for (const {body} of sent) {
  assert.ok(body.endsWith('© '+year+' Yhan Lopes. Todos os direitos reservados sobre os elementos de sua titularidade.'));
  assert.equal(body.split('©').length,2);
}
recipient='outra@example.org';
assert.throws(()=>ctx.verificarFlowtask(),/conta Google/);
