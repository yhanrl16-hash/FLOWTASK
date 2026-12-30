const {onSchedule} = require('firebase-functions/v2/scheduler');
const {onCall,HttpsError} = require('firebase-functions/v2/https');
const {defineSecret,defineString} = require('firebase-functions/params');
const {randomUUID} = require('node:crypto');
const {pendingJudicial,paymentCalendarDay} = require('./judicialSources.cjs');
const {testMessage,settings,message,send,digest,timeZone,hourAt} = require('./judicialMail.cjs');
// A publicação inicial do painel não precisa da chave nem do agendador.
const panelOnly = process.env.JUDICIAL_PANEL_ONLY === 'true';
const key = panelOnly ? null : defineSecret('RESEND_API_KEY');
const sender = defineString('JUDICIAL_MAIL_FROM',{default:''});

module.exports = (db,requireAdmin) => {
  const config = db.doc('flowtaskAutomations/judicial');
  const history = config.collection('history');
  const catalog = db.doc('flowtaskSettings/stages');
  const deliver = (route,content,id) => send(key.value(),sender.value(),route,content,id);
  const manageJudicialAlerts = onCall({secrets:key?[key]:[]},async req=>{
    await requireAdmin(req);
    const {action,input,day} = req.data || {};
    if(action==='read'){
      const [snap,logs,users]=await Promise.all([config.get(),history.orderBy('at','desc').limit(30).get(),
        db.collection('flowtaskAccounts').where('active','==',true).select('email').get()]);
      return {config:snap.data()?.settings||null,history:logs.docs.map(d=>d.data()),
        users:users.docs.map(d=>d.data().email).filter(Boolean),ready:Boolean(sender.value()&&key?.value())};
    }
    if(action==='disable'){
      await config.update({'settings.enabled':false,updatedBy:req.auth.uid});
      return {ok:true};
    }
    let value;
    try {value=settings(input);} catch(e){throw new HttpsError('invalid-argument',e.message);}
    if((action==='test'||value.enabled)&&(!sender.value()||!key?.value())) throw new HttpsError('failed-precondition','Configure o serviço de envio.');
    if(action==='save'){
      await config.set({settings:value,updatedBy:req.auth.uid});
      return {ok:true};
    }
    if(action!=='test'||!Object.hasOwn(value.routes,day)) throw new HttpsError('invalid-argument','Ação inválida.');
    const route=value.routes[day];
    const log=history.doc();
    await log.create({at:Date.now(),day,route,status:'Enviando',reference:'Teste'});
    try{
      await deliver(route,testMessage(value,day),randomUUID());
    }catch{
      await log.update({status:'Falha'});
      throw new HttpsError('unavailable','Falha no envio de teste. Confira o remetente e os destinatários.');
    }
    await log.update({status:'Aceito pelo provedor'});
    return {ok:true};
  });

  if(panelOnly) return {manageJudicialAlerts};
  const runJudicialAlerts=onSchedule({schedule:'0 * * * *',timeZone,secrets:[key],timeoutSeconds:540,maxInstances:1,retryCount:2,minBackoffSeconds:120},async event=>{
    const now=new Date(), today=paymentCalendarDay(now);
    const initial=(await config.get()).data()?.settings;
    if(!initial?.enabled || hourAt(now)!==initial.hour || paymentCalendarDay(new Date(event.scheduleTime))!==today) return;
    const stages=(await catalog.get()).data()?.stages;
    const query=db.collection('flowtaskProcesses').where('task.category','==','Acordo Jurídico');
    let failed=0;
    for await (const doc of query.stream()){
      try {
        for(const row of pendingJudicial(doc.data().task,stages,now)){
          if(!initial.routes[row.days]) continue;
          const id=digest([doc.id,row.id,row.date,row.days]);
          const log=history.doc(id);
          // A reserva é atômica. Só o vencedor envia e o provedor recebe a mesma chave nas tentativas.
          const job=await db.runTransaction(async tx=>{
            const [prior,current,latest,stageDoc]=await tx.getAll(log,doc.ref,config,catalog);
            const previous=prior.data(), live=latest.data()?.settings, clock=new Date();
            if(previous && (previous.status==='Aceito pelo provedor'||(previous.status==='Enviando'&&Date.now()-previous.at<60000))) return;
            if(!live?.enabled || live.hour!==hourAt(clock) || paymentCalendarDay(clock)!==today) return;
            const route=live.routes[row.days],task=current.data()?.task;
            const found=pendingJudicial(task,stageDoc.data()?.stages,clock).find(r=>r.id===row.id&&r.date===row.date);
            if(!route||!found) return;
            const content=message(live,task,found);
            tx.set(log,{at:Date.now(),day:row.days,route,reference:(task.processNumber||doc.id)+' • '+row.id,status:'Enviando',attempts:(previous?.attempts||0)+1});
            return {route,content};
          });
          if(!job) continue;
          try {await deliver(job.route,job.content,id);}
          catch {await log.update({status:'Falha'});failed++;continue;}
          await log.update({status:'Aceito pelo provedor'});
          await new Promise(resolve=>setTimeout(resolve,550));
        }
      }catch {failed++;}
    }
    if(failed) throw Error('Falhas na execução de alertas judiciais: '+failed);
  });
  return {manageJudicialAlerts,runJudicialAlerts};
};
