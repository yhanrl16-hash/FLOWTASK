import {candidates,groupCandidates} from '../utils/judicialBatch';
import {paymentCalendarDay} from '../utils/judicialAlerts';
import type {ProcessTask} from '../types';

import {collection,doc,getDocFromServer,getDocsFromServer,limit,orderBy,query,serverTimestamp,updateDoc,where,runTransaction} from 'firebase/firestore';
import {auth} from './googleAuth';
import {accessDb} from './accountAccess';
import {settings} from '../../functions/judicialMail.cjs';

const config=doc(accessDb,'flowtaskGmail','config');
const status=doc(accessDb,'flowtaskGmail','status');
const test=doc(accessDb,'flowtaskGmail','test');

async function historyKey(parts:unknown[]){
  const bytes=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(JSON.stringify(parts)));
  return btoa(String.fromCharCode(...new Uint8Array(bytes))).replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,'');
}
export async function previewJudicial(){
  const saved=(await getDocFromServer(config)).data();
  if(!saved||saved.sender!==auth.currentUser?.email?.toLowerCase())throw Error('Use a conta vinculada e salve os destinatários primeiro.');
  const cfg=settings(JSON.parse(saved.payload));
  const [docs,stages]=await Promise.all([
    getDocsFromServer(query(collection(accessDb,'flowtaskProcesses'),where('task.category','==','Acordo Jurídico'))),
    getDocFromServer(doc(accessDb,'flowtaskSettings','stages'))
  ]);
  const now=new Date();
  const rows=docs.docs.flatMap(d=>candidates('projects/'+accessDb.app.options.projectId+'/databases/(default)/documents/'+d.ref.path,
    d.data().task as ProcessTask,stages.data()?.stages,now,cfg.routes));
  const ready=await Promise.all(rows.map(async item=>{
    const id=await historyKey(item.key);
    if((await getDocFromServer(doc(status,'history',id))).exists())return null;
    return {id,name:item.name,group:item.group,route:item.route,row:item.row,number:item.task.processNumber};
  }));
  const groups=groupCandidates(ready.filter(item=>item!==null));
  return {groups,today:paymentCalendarDay(now),config:saved.payload,at:now.getTime()};
}
export type JudicialPreview=Awaited<ReturnType<typeof previewJudicial>>;

export async function gmailPanel(action:string,input:unknown,day:number,preview?:JudicialPreview){
  const user=auth.currentUser;
  if(!user?.email || !user.emailVerified) throw new Error('Entre com a conta Google verificada do administrador.');
  const sender=user.email.toLowerCase();
  if(action==='disable') await updateDoc(config,{enabled:false});
  if(action==='save'||action==='test'||action==='manual'){
    const value=settings(input);
    let payload=JSON.stringify(value);
    await runTransaction(accessDb,async tx=>{
      const current=(await tx.get(config)).data();
      const pulse=(await tx.get(status)).data();
      const connected=current?.sender===sender && pulse?.email===sender && pulse?.state!=='Desconectado' && Date.now()-pulse?.at<1200000;
      if(current?.sender && current.sender!==sender) throw Error('Use a conta remetente já vinculada para alterar os alertas.');
      if((action==='manual'||value.enabled)&&pulse?.protocol!==2)throw Error('Atualize o Código.gs e execute instalarFlowtask antes de usar a nova agenda.');
      if((action==='manual'||action==='test'||value.enabled)&&!connected) throw Error('Conecte a conta no Apps Script e atualize o painel.');
      if(action==='manual'){
        if(!preview?.groups.length||current?.payload!==preview.config||preview.today!==paymentCalendarDay()||Date.now()-preview.at>300000)
          throw Error('Prévia vencida ou configuração alterada. Atualize os processos aptos.');
        const keys=preview.groups.flat().map(item=>item.id);
        payload=JSON.stringify({mode:'manual',config:preview.config,today:preview.today,keys});
        if(payload.length>32000)throw Error('Lista muito grande para envio manual. Utilize o agendamento.');
      }
      if(action==='test'||action==='manual'){
        const pending=(await tx.get(test)).data();
        if(pending && Date.now()-pending.at.toMillis()<900000) throw Error('Já existe uma solicitação na fila. Atualize o histórico em alguns minutos.');
        tx.set(test,{sender,payload,day,id:(action==='manual'?'manual-':'')+crypto.randomUUID(),at:serverTimestamp()});
      }else tx.set(config,{sender,owner:user.uid,payload,enabled:value.enabled,updatedAt:serverTimestamp()});
    });
  }
  const [saved,health,logs,users,queue]=await Promise.all([
    getDocFromServer(config),getDocFromServer(status),
    getDocsFromServer(query(collection(status,'history'),orderBy('at','desc'),limit(30))),
    getDocsFromServer(query(collection(accessDb,'flowtaskAccounts'),where('active','==',true))),
    getDocFromServer(test)
  ]);
  const cfg=saved.data(),pulse=health.data(),queued=queue.data();
  const ready=Boolean(cfg&&pulse&&pulse.email===cfg.sender&&pulse.state!=='Desconectado'&&Date.now()-pulse.at<1200000);
  return {protocol:pulse?.protocol,sender:cfg?.sender||sender,ready,registered:!!cfg,quota:pulse?.quota,at:pulse?.at,state:pulse?.state,
    pending:!!queued&&Date.now()-queued.at.toMillis()<900000,
    config:cfg?{...JSON.parse(cfg.payload),enabled:cfg.enabled}:null,
    users:users.docs.map(d=>d.data().email).filter(Boolean),
    history:logs.docs.map(d=>({...d.data(),route:JSON.parse(d.data().route)}))};
}
