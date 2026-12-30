import {collection,doc,getDocFromServer,getDocsFromServer,limit,orderBy,query,serverTimestamp,updateDoc,where,runTransaction} from 'firebase/firestore';
import {auth} from './googleAuth';
import {accessDb} from './accountAccess';
import {settings} from '../../functions/judicialMail.cjs';

const config=doc(accessDb,'flowtaskGmail','config');
const status=doc(accessDb,'flowtaskGmail','status');
const test=doc(accessDb,'flowtaskGmail','test');

export async function gmailPanel(action:string,input:unknown,day:number){
  const user=auth.currentUser;
  if(!user?.email || !user.emailVerified) throw new Error('Entre com a conta Google verificada do administrador.');
  const sender=user.email.toLowerCase();
  if(action==='disable') await updateDoc(config,{enabled:false});
  if(action==='save'||action==='test'){
    const value=settings(input);
    const payload=JSON.stringify(value);
    await runTransaction(accessDb,async tx=>{
      const current=(await tx.get(config)).data();
      const pulse=(await tx.get(status)).data();
      const connected=current?.sender===sender && pulse?.email===sender && pulse?.state!=='Desconectado' && Date.now()-pulse?.at<1200000;
      if(current?.sender && current.sender!==sender) throw Error('Use a conta remetente já vinculada para alterar os alertas.');
      if((action==='test'||value.enabled)&&!connected) throw Error('Conecte a conta no Apps Script e atualize o painel.');
      if(action==='test'){
        const pending=(await tx.get(test)).data();
        if(pending && Date.now()-pending.at.toMillis()<900000) throw Error('Já existe um teste na fila. Atualize o histórico em alguns minutos.');
        tx.set(test,{sender,payload,day,id:crypto.randomUUID(),at:serverTimestamp()});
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
  return {sender:cfg?.sender||sender,ready,registered:!!cfg,quota:pulse?.quota,at:pulse?.at,state:pulse?.state,
    pending:!!queued&&Date.now()-queued.at.toMillis()<900000,
    config:cfg?{...JSON.parse(cfg.payload),enabled:cfg.enabled}:null,
    users:users.docs.map(d=>d.data().email).filter(Boolean),
    history:logs.docs.map(d=>({...d.data(),route:JSON.parse(d.data().route)}))};
}
