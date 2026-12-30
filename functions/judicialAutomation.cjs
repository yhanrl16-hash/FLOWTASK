// Executado no Apps Script privado. Nunca publicar como aplicativo web.
const {pendingJudicial,paymentCalendarDay}=require('../src/utils/judicialAlerts');
const {message,testMessage,settings,send,hourAt}=require('./judicialMail.cjs');
const {POLICY_ACCEPTANCE_VERSION}=require('../src/content/flowtaskPolicies');
const root='projects/flowtask-81d5f/databases/(default)/documents';
const box='/flowtaskGmail/';
const fields=['category','currentStageId','currentStageStartedAt','completionRegistration','isArchived',
  'archiveDestination','remittances','agreementData','paymentEntries','paymentAllocations','paymentProcessNumber',
  'paymentDate','payment','approvals','approvalForwardedAt','approvalEffectiveRegistration','enterprise','clientName','processNumber'];
function request(path,method='get',body,optional=false){
  const options={method,headers:{Authorization:'Bearer '+ScriptApp.getOAuthToken()},muteHttpExceptions:true,followRedirects:false};
  if(body){options.contentType='application/json';options.payload=JSON.stringify(body);}
  const response=UrlFetchApp.fetch('https://firestore.googleapis.com/v1/'+root+path,options);
  const code=response.getResponseCode();
  if(optional && code===404) return null;
  if(code<200||code>=300) throw Error('Firestore HTTP '+code+'. Confira a conta e a permissão de acesso ao projeto.');
  return JSON.parse(response.getContentText()||'{}');
}
function decode(v){
  if(v.mapValue) return unpack(v.mapValue);
  if(v.arrayValue) return (v.arrayValue.values||[]).map(decode);
  if(v.integerValue!==undefined) return Number(v.integerValue);
  return Object.values(v)[0];
}
function unpack(doc){
  return Object.fromEntries(Object.entries(doc.fields||{}).map(([k,v])=>[k,decode(v)]));
}
function pack(obj){
  return {fields:Object.fromEntries(Object.entries(obj).map(([k,v])=>[k,typeof v==='number'?{integerValue:String(v)}:{stringValue:v}]))};
}
const read=key=>request(box+key,'get',null,true);
function enviarEmailFlowtask(m) {
  const address = 'flowtask.admin@gmail.com';
  const encode = s => Utilities.base64Encode(s, Utilities.Charset.UTF_8);
  const word = s => '=?UTF-8?B?' + encode(s) + '?=';
  const subject = Array.from(m.subject);
  const parts = [];
  while (subject.length) parts.push(word(subject.splice(0, 10).join('')));
  const headers = [
    'From: ' + word('FLOWTASK | Não Responda') + ' <' + address + '>',
    'Reply-To: flowtask.admin+respostas-flowtask@gmail.com',
    'Subject: ' + parts.join('\r\n ')
  ];
  for (const key of ['to','cc','bcc']) {
    if (!m[key]) continue;
    if (/[\r\n]/.test(m[key])) throw Error('Destinatário inválido');
    headers.push(key + ': ' + m[key].split(',').join(',\r\n '));
  }
  const boundary='ft_alt_2026';
  headers.push('MIME-Version: 1.0','Content-Type: multipart/alternative; boundary="'+boundary+'"','');
  for (const [type,body] of [['plain',m.body],['html',m.htmlBody]]) {
    headers.push('--'+boundary,'Content-Type: text/'+type+'; charset=UTF-8',
      'Content-Transfer-Encoding: base64','',encode(body).match(/.{1,76}/g).join('\r\n'));
  }
  headers.push('--'+boundary+'--','');
  const raw = Utilities.base64EncodeWebSafe(headers.join('\r\n'), Utilities.Charset.UTF_8);
  const result = Gmail.Users.Messages.send({raw}, 'me');
  if (!result || !result.id) throw Error('Envio sem confirmação do Gmail.');
}
function authorized(){
  const cfg=read('config');
  if(!cfg) throw Error('Salve a configuração do Gmail no Flowtask.');
  const data=unpack(cfg);
  const email=Session.getEffectiveUser().getEmail().toLowerCase();
  if(!email || email!==data.sender) throw Error('Use a conta Google cadastrada como remetente.');
  if(!request('/flowtaskPolicyAcceptances/'+encodeURIComponent(data.owner+'_'+POLICY_ACCEPTANCE_VERSION),'get',null,true))
    throw Error('Aceite a política atual no Flowtask.');
  const account=unpack(request('/flowtaskAccounts/'+encodeURIComponent(data.owner)));
  if(!account.active || account.email!==email || account.role!=='Administrador' ||
    !unpack(request('/flowtaskDepartments/'+encodeURIComponent(account.departmentId))).active)
    throw Error('Administrador ou departamento inativo.');
  return {...settings(JSON.parse(data.payload)),enabled:data.enabled===true,email,version:cfg.updateTime};
}
function hash(value){
  return Utilities.base64EncodeWebSafe(Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256,JSON.stringify(value))).replace(/=+$/,'');
}
function deliver(id,route,content,reference,day,test){
  const path=box+'status/history/'+id;
  if(read('status/history/'+id)) return;
  const log={at:Date.now(),day,reference,route:JSON.stringify(route),status:'Reservado • conferir se interrompido'};
  const writes=[{update:{name:root+path,...pack(log)},currentDocument:{exists:false}}];
  if(test) writes.push({delete:root+box+'test',currentDocument:{updateTime:test.updateTime}});
  const count=route.to.length+route.cc.length+route.bcc.length;
  if(MailApp.getRemainingDailyQuota()<count) throw Error('Cota insuficiente');
  request(':commit','post',{writes});
  // Não repetir automaticamente um envio de resultado incerto.
  try{send({getRemainingDailyQuota:()=>MailApp.getRemainingDailyQuota(),sendEmail:enviarEmailFlowtask},route,content);log.status='Enviado pelo Gmail';}
  catch{log.status='Falha • confira os enviados antes de repetir';}
  request(path,'patch',pack(log));
  return log.status;
}
function processTest(cfg){
  const test=read('test');
  if(!test) return;
  const t=unpack(test);
  if(t.sender!==cfg.email||Date.now()-Date.parse(t.at)>=900000) return;
  const sample=settings(JSON.parse(t.payload));
  deliver('test-'+t.id,sample.routes[t.day],testMessage(sample,t.day),'Teste',t.day,test);
}
function scan(cfg,now){
  const day=paymentCalendarDay(now);
  const props=PropertiesService.getScriptProperties();
  const key=day+'-'+cfg.version;
  if(!cfg.enabled || hourAt(now)<cfg.hour || props.getProperty('done')===key) return;
  const stageDoc=request('/flowtaskSettings/stages','get',null,true);
  const stages=stageDoc?unpack(stageDoc).stages:undefined;
  const query={from:[{collectionId:'flowtaskProcesses'}],
    select:{fields:fields.map(f=>({fieldPath:'task.'+f}))},
    where:{fieldFilter:{field:{fieldPath:'task.category'},op:'EQUAL',value:{stringValue:'Acordo Jurídico'}}},
    orderBy:[{field:{fieldPath:'__name__'},direction:'ASCENDING'}],limit:20};
  const checkpoint=JSON.parse(props.getProperty('cursor')||'{}');
  if(checkpoint.key===key) query.startAt={values:[{referenceValue:checkpoint.name}],before:false};
  while(Date.now()-now.getTime()<210000){
    const docs=request(':runQuery','post',{structuredQuery:query}).filter(r=>r.document).map(r=>r.document);
    for(const d of docs){
      const rows=pendingJudicial(unpack(d).task,stages,now).filter(r=>cfg.routes[r.days]);
      for(const row of rows){
        const id=hash([d.name,row.id,row.date,row.days]);
        if(read('status/history/'+id)) continue;
        const live=read('config');
        if(!live||live.updateTime!==cfg.version||paymentCalendarDay(new Date())!==day) return;
        const updated=request('/flowtaskProcesses/'+encodeURIComponent(d.name.split('/').pop()),'get',null,true);
        if(!updated) continue;
        const task=unpack(updated).task;
        const fresh=pendingJudicial(task,stages,new Date()).find(r=>r.id===row.id && r.date===row.date);
        if(fresh) deliver(id,cfg.routes[row.days],message(cfg,task,fresh),(task.processNumber||'Processo')+' • '+row.id,row.days);
      }
      if(Date.now()-now.getTime()>210000){
        props.setProperty('cursor',JSON.stringify({key,name:d.name}));
        return;
      }
    }
    if(docs.length<query.limit){
      props.setProperty('done',key);
      props.deleteProperty('cursor');
      return;
    }
    const name=docs[docs.length-1].name;
    props.setProperty('cursor',JSON.stringify({key,name}));
    query.startAt={values:[{referenceValue:name}],before:false};
  }
}
function report(email,state){
  request(box+'status','patch',pack({email,state,at:Date.now(),quota:MailApp.getRemainingDailyQuota()}));
}
function tick(){
  const lock=LockService.getScriptLock();
  if(!lock.tryLock(1000))return;
  try{
    const cfg=authorized();
    try{
      processTest(cfg);
      scan(cfg,new Date());
      report(cfg.email,'Conectado');
    }catch(e){
      report(cfg.email,e.message==='Cota insuficiente'?'Cota insuficiente':'Falha na rotina • confira Execuções');
      throw e;
    }
  }finally{lock.releaseLock();}
}
function removeTriggers(){
  ScriptApp.getProjectTriggers().filter(t=>t.getHandlerFunction()==='verificarFlowtask').forEach(t=>ScriptApp.deleteTrigger(t));
}
function install(){
  const cfg=authorized();
  MailApp.getRemainingDailyQuota();
  removeTriggers();
  ScriptApp.newTrigger('verificarFlowtask').timeBased().everyMinutes(5).create();
  report(cfg.email,'Conectado');
}
function disconnect(){
  removeTriggers();
  const cfg=authorized();
  report(cfg.email,'Desconectado');
}
module.exports={install,tick,disconnect};
