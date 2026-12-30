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
  assert.equal(h.to,'a@example.org');
  assert.equal(h.cc,'b@example.org');
  assert.equal(h.bcc,'c@example.org');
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
  Utilities:{Charset:{UTF_8:'utf8'},base64Encode:s=>Buffer.from(s).toString('base64'),base64EncodeWebSafe:s=>typeof s==='string'?Buffer.from(s).toString('base64url'):'unique',computeDigest:()=>[],DigestAlgorithm:{}},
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
recipient='outra@example.org';
assert.throws(()=>ctx.verificarFlowtask(),/conta Google/);
