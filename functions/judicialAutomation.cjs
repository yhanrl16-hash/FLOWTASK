// Executado no Apps Script privado. Nunca publicar como aplicativo web.
const {candidates,groupCandidates,testCandidates}=require('../src/utils/judicialBatch');
const {paymentCalendarDay}=require('../src/utils/judicialAlerts');
const {batchMessage,testMessage,settings,send,hourAt}=require('./judicialMail.cjs');
const {POLICY_ACCEPTANCE_VERSION}=require('../src/content/flowtaskPolicies');
const root='projects/flowtask-81d5f/databases/(default)/documents';
const box='/flowtaskGmail/';
const fields=['category','currentStageId','currentStageStartedAt','completionRegistration','isArchived',
  'archiveDestination','remittances','agreementData','paymentEntries','paymentAllocations','paymentProcessNumber',
  'paymentDate','payment','approvals','approvalForwardedAt','approvalEffectiveRegistration','enterprise','clientName','processNumber','loteamento','quadra','lote','sublote','customFields.`Loteamento cadastrado`'];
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
function authorized(cfg=read('config')){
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
  return {...settings(JSON.parse(data.payload)),enabled:data.enabled===true,email,payload:data.payload,version:cfg.updateTime};
}
function hash(value){
  return Utilities.base64EncodeWebSafe(Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256,JSON.stringify(value))).replace(/=+$/,'');
}
function deliver(id,route,content,reference,day,test,reservations=[]){
  const path=box+'status/history/'+id;
  if(read('status/history/'+id)) return;
  const log={at:Date.now(),day,reference,route:JSON.stringify(route),status:'Reservado • conferir se interrompido'};
  const writes=[...reservations,{update:{name:root+path,...pack(log)},currentDocument:{exists:false}}];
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
// O painel usa TextEncoder. Preserve as chaves históricas dos envios automáticos.
function selectionHash(key){
  const bytes=Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256,JSON.stringify(key),Utilities.Charset.UTF_8);
  return Utilities.base64EncodeWebSafe(bytes).replace(/=+$/,'');
}
function processRealTest(cfg,now,test,t,data){
  const stageDoc=request('/flowtaskSettings/stages','get',null,true);
  const stages=stageDoc?unpack(stageDoc).stages:undefined;
  let reason=data.today!==paymentCalendarDay(now)?'A data da consulta mudou.':
    data.config!==cfg.payload?'As configurações mudaram.':'Seleção inválida ou repetida.';
  const items=[],seen=new Set();
  const valid=data.today===paymentCalendarDay(now)&&data.config===cfg.payload&&
    Array.isArray(data.selection)&&data.selection.length>0&&data.selection.length<=50;
  if(valid)for(const selected of data.selection){
    if(!selected||typeof selected.id!=='string'||!selected.id||/[\/]/.test(selected.id)||seen.has(selected.hash))break;
    const doc=request('/flowtaskProcesses/'+encodeURIComponent(selected.id),'get',null,true);
    if(!doc){reason='Processo não encontrado.';break;}
    const rows=testCandidates(selected.id,unpack(doc).task,stages,now,data.filter);
    const match=rows.find(i=>selectionHash(i.key)===selected.hash);
    if(!match){
      reason='Item '+(items.length+1)+(rows.length?' com dados alterados.':' fora do filtro ou sem parcela apta.');
      break;
    }
    seen.add(selected.hash);
    items.push(match);
  }
  const route=settings({hour:0,routes:{10:{to:data.to}}}).routes[10];
  const validTo=route.to.length===1&&route.to[0]===data.to;
  if(!validTo)reason='Destinatário de teste inválido.';
  if(valid&&items.length===data.selection.length&&validTo){
    reason='A configuração ou a data mudou durante a conferência.';
    const content=batchMessage(cfg,items,now,true);
    const live=read('config');
    if(live&&live.updateTime===cfg.version&&paymentCalendarDay(new Date())===data.today){
      return deliver('test-'+t.id,route,content,'Teste real • '+items.map(i=>i.task.processNumber).join(', '),10,test);
    }
  }
  const log={at:Date.now(),day:10,reference:'Teste real cancelado',route:JSON.stringify({to:validTo?route.to:[],cc:[],bcc:[]}),status:reason+' Refazer a consulta.'};
  request(':commit','post',{writes:[
    {delete:root+box+'test',currentDocument:{updateTime:test.updateTime}},
    {update:{name:root+box+'status/history/test-'+t.id,...pack(log)},currentDocument:{exists:false}}
  ]});
}
function processQueue(cfg,now,test){
  if(!test) return;
  const t=unpack(test);
  if(t.sender!==cfg.email||Date.now()-Date.parse(t.at)>=900000) return;
  const data=JSON.parse(t.payload);
  if(data.mode==='real-test'&&t.id.startsWith('real-'))return processRealTest(cfg,now,test,t,data);
  if(data.mode==='manual' && t.id.startsWith('manual-')){
    const valid=data.config===cfg.payload && data.today===paymentCalendarDay(now) && Array.isArray(data.keys) && data.keys.length;
    const count=valid?scan(cfg,now,new Set(data.keys),data.selected===true?t.id:null):0;
    const status=!valid?'Configuração ou data alterada • atualize a lista':count?'Envio manual processado • consulte os lotes':'Nenhuma parcela ainda apta';
    const log={at:Date.now(),day:10,reference:'Solicitação manual',route:JSON.stringify({to:[],cc:[],bcc:[]}),status};
    request(':commit','post',{writes:[
      {delete:root+box+'test',currentDocument:{updateTime:test.updateTime}},
      {update:{name:root+box+'status/history/'+t.id,...pack(log)},currentDocument:{exists:false}}
    ]});
    return;
  }
  const sample=settings(data);
  deliver('test-'+t.id,sample.routes[t.day],testMessage(sample,t.day),'Teste',t.day,test);
}
function scheduled(cfg,now){
  const day=paymentCalendarDay(now);
  if(!cfg.enabled||day<cfg.startDate||(cfg.frequency!=='daily'&&day!==cfg.startDate))return false;
  const minute=Number(new Intl.DateTimeFormat('en-GB',{timeZone:'America/Araguaina',minute:'2-digit'}).format(now));
  return hourAt(now)*60+minute>=cfg.hour*60+cfg.minute;
}
function scan(cfg,now,manual,requestId){
  // Pedidos antigos usam as reservas da agenda. Cada nova confirmação manual tem identidade própria.
  const plan=!manual&&cfg.frequency==='selected-once'?cfg.schedule:null;
  if(plan){
    requestId='scheduled-'+plan.id;
    if(read('status/history/'+requestId))return 0;
  }
  const allowed=plan?new Set(plan.keys):manual;
  const selectionId=item=>requestId?selectionHash(item.selection):hash(item.key);
  const day=paymentCalendarDay(now);
  const props=PropertiesService.getScriptProperties();
  const key=day+'-'+cfg.version;
  if(!manual&&(!scheduled(cfg,now)||props.getProperty('done')===key))return 0;
  const stageDoc=request('/flowtaskSettings/stages','get',null,true);
  const stages=stageDoc?unpack(stageDoc).stages:undefined;
  const query={from:[{collectionId:'flowtaskProcesses'}],
    select:{fields:fields.map(f=>({fieldPath:'task.'+f}))},
    where:{fieldFilter:{field:{fieldPath:'task.category'},op:'EQUAL',value:{stringValue:'Acordo Jurídico'}}},
    orderBy:[{field:{fieldPath:'__name__'},direction:'ASCENDING'}],limit:50};
  const items=[];
  const seen=new Set();
  for(;;){
    const docs=request(':runQuery','post',{structuredQuery:query}).filter(r=>r.document).map(r=>r.document);
    for(const d of docs){
      for(const item of candidates(d.name,unpack(d).task,stages,now,cfg.routes,!!requestId)){
        const id=selectionId(item);
        if(seen.has(id)||(allowed&&!allowed.has(id))||(!requestId&&read('status/history/'+id)))continue;
        seen.add(id);
        items.push({...item,id});
      }
    }
    if(docs.length<query.limit)break;
    query.startAt={values:[{referenceValue:docs[docs.length-1].name}],before:false};
  }
  let count=0, reviewed=0;
  for(const group of groupCandidates(items)){
    const fresh=[],writes=[];
    for(const item of group){
      const doc=request('/flowtaskProcesses/'+encodeURIComponent(item.name.split('/').pop()),'get',null,true);
      if(!doc)continue;
      const actual=candidates(item.name,unpack(doc).task,stages,now,cfg.routes,!!requestId).find(x=>selectionId(x)===item.id);
      if(!actual)continue;
      fresh.push(actual);
      // Um aviso antecipado não consome a reserva dos dez dias.
      if(actual.row.days<0||actual.row.days>10)continue;
      const automaticId=hash(actual.key);
      for(const id of new Set([automaticId,hash(actual.initial)])){
        if((requestId||id!==automaticId)&&read('status/history/'+id))continue;
        writes.push({update:{name:root+box+'status/history/'+id,...pack({reference:actual.task.processNumber||'Processo',batch:group[0].id})},currentDocument:{exists:false}});
      }
    }
    if(!fresh.length)continue;
    const live=read('config');
    if(!live||live.updateTime!==cfg.version||paymentCalendarDay(new Date())!==day)throw Error('Atualize a configuração.');
    const ref=fresh.map(i=>(i.task.processNumber||'Processo')+' • '+i.row.purpose+' • '+i.row.date).join(' | ');
    reviewed+=fresh.length;
    const batchId=requestId?requestId+'-'+selectionHash(group[0].group):'batch-'+hash(fresh[0].key);
    const status=deliver(batchId,group[0].route,batchMessage(cfg,fresh,now),ref,group[0].day,null,writes);
    if(status)count++;
  }
  if(plan){
    const log={at:Date.now(),day:10,reference:'Agendamento único por seleção',
      route:JSON.stringify({to:[],cc:[],bcc:[]}),
      status:'Verificação concluída • '+reviewed+' de '+plan.keys.length+' parcela(s) apta(s) • confira o resultado de cada lote'};
    request(':commit','post',{writes:[{update:{name:root+box+'status/history/'+requestId,...pack(log)},currentDocument:{exists:false}}]});
  }
  if(!manual)props.setProperty('done',key);
  return count;
}
function report(email,state){
  request(box+'status','patch',pack({email,state,protocol:2,scheduledSelection:1,manualSelection:1,realTest:1,at:Date.now(),quota:MailApp.getRemainingDailyQuota()}));
}
function tick(){
  const lock=LockService.getScriptLock();
  if(!lock.tryLock(1000))return;
  try{
    const now=new Date(), source=read('config'), queue=read('test');
    const props=PropertiesService.getScriptProperties();
    // A consulta por minuto só precisa das leituras de autorização quando há trabalho ou renovação do estado.
    if(source&&!queue&&now.getTime()-Number(props.getProperty('heartbeat')||0)<300000){
      const data=unpack(source);
      const plan={...settings(JSON.parse(data.payload)),enabled:data.enabled===true};
      if(!scheduled(plan,now)||props.getProperty('done')===paymentCalendarDay(now)+'-'+source.updateTime)return;
    }
    const cfg=authorized(source);
    try{
      processQueue(cfg,now,queue);
      scan(cfg,new Date());
      report(cfg.email,'Conectado');
      props.setProperty('heartbeat',String(now.getTime()));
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
  const previous=ScriptApp.getProjectTriggers().filter(t=>t.getHandlerFunction()==='verificarFlowtask');
  ScriptApp.newTrigger('verificarFlowtask').timeBased().everyMinutes(1).create();
  previous.forEach(t=>ScriptApp.deleteTrigger(t));
  report(cfg.email,'Conectado');
}
function disconnect(){
  removeTriggers();
  const cfg=authorized();
  report(cfg.email,'Desconectado');
}
module.exports={install,tick,disconnect};
