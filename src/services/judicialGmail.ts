import {futureWindows,projectSchedule} from '../utils/judicialSchedule';
import {propertySummary,reviewReason,candidates,groupCandidates,testCandidates,validateTestRange,type TestRange} from '../utils/judicialBatch';
import {paymentCalendarDay} from '../utils/judicialAlerts';
import type {ProcessTask} from '../types';

import {documentId,onSnapshot,type DocumentData,collection,doc,getDocFromServer,getDocsFromServer,limit,orderBy,query,serverTimestamp,updateDoc,where,runTransaction} from 'firebase/firestore';
import {auth} from './googleAuth';
import {accessDb} from './accountAccess';
import {settings} from '../../functions/judicialMail.cjs';

const config=doc(accessDb,'flowtaskGmail','config');
const status=doc(accessDb,'flowtaskGmail','status');
const test=doc(accessDb,'flowtaskGmail','test');

const queueLifetime=900000;
export function confirmedKeys(queue:DocumentData,cfg:DocumentData,pulse:DocumentData,now=Date.now()):string[]{
  const age=now-queue.at?.toMillis();
  if(!(age>=0&&age<queueLifetime)||!queue.id?.startsWith('manual-')||
    !cfg.sender||queue.sender!==cfg.sender||pulse.email!==cfg.sender||
    pulse.state!=='Conectado'||pulse.protocol!==2||pulse.manualSelection!==1||
    !(now-pulse.at<1200000)||pulse.quota===0)return [];
  try{
    const request=JSON.parse(queue.payload);
    if(request.mode==='manual'&&request.selected===true&&request.config===cfg.payload&&
      request.today===paymentCalendarDay(new Date(now))&&Array.isArray(request.keys)&&
      request.keys.every((key:unknown)=>typeof key==='string'&&key.length>0))
      return request.keys;
  }catch{ /* Um pedido ilegível não confirma nenhuma parcela. */ }
  return [];
}

// O mesmo documento recebe testes e envios oficiais. Nunca confirmar uma gravação local.
export function watchJudicialQueue(update:(keys:string[])=>void,finish:(message:string)=>void){
  const docs=new Map<string,DocumentData>();
  let stopped=false;
  let timer:ReturnType<typeof setTimeout>;
  function end(message:string){
    if(stopped)return;
    stopped=true;
    finish(message);
  }
  function check(){
    clearTimeout(timer);
    if(stopped)return;
    const queue=docs.get(test.id);
    const cfg=docs.get(config.id),pulse=docs.get(status.id);
    if(!queue||!cfg||!pulse){update([]);return;}
    const remaining=queue.at?.toMillis()+queueLifetime-Date.now();
    if(!(remaining>0))return end('Prazo da fila encerrado. Atualize o histórico para conferir o resultado.');
    update(confirmedKeys(queue,cfg,pulse));
    timer=setTimeout(check,Math.min(remaining,5000));
  }
  const unsubscribe=[test,config,status].map(ref=>onSnapshot(ref,{includeMetadataChanges:true},snapshot=>{
    if(stopped)return;
    if(snapshot.metadata.fromCache||snapshot.metadata.hasPendingWrites)docs.delete(ref.id);
    else if(ref===test&&!snapshot.exists())return end('Solicitação fora da fila. Atualize o histórico para conferir o resultado.');
    else docs.set(ref.id,snapshot.data()??{});
    check();
  },()=>end('Não foi possível verificar a fila. Atualize a conexão e o histórico.')));
  return ()=>{stopped=true;clearTimeout(timer);unsubscribe.forEach(stop=>stop());};
}

async function historyKey(parts:unknown){
  const bytes=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(JSON.stringify(parts)));
  return btoa(String.fromCharCode(...new Uint8Array(bytes))).replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,'');
}
export async function previewJudicial(){
  const saved=(await getDocFromServer(config)).data();
  const canSend=!!saved&&saved.sender===auth.currentUser?.email?.toLowerCase();
  const routes=saved?settings(JSON.parse(saved.payload)).routes:{10:{to:[],cc:[],bcc:[]}};
  const [docs,stages]=await Promise.all([
    getDocsFromServer(query(collection(accessDb,'flowtaskProcesses'),where('task.category','==','Acordo Jurídico'))),
    getDocFromServer(doc(accessDb,'flowtaskSettings','stages'))
  ]);
  const now=new Date();
  const review:{id:string;number:string;client:string;property:string;reason:string}[]=[];
  const rows=docs.docs.flatMap(d=>{
    const task=d.data().task as ProcessTask;
    const name='projects/'+accessDb.app.options.projectId+'/databases/(default)/documents/'+d.ref.path;
    const items=candidates(name,task,stages.data()?.stages,now,routes,true);
    if(!items.length){
      const reason=reviewReason(task,stages.data()?.stages);
      if(reason)review.push({id:d.id,number:task.processNumber,client:task.clientName,property:propertySummary(task),reason});
    }
    return items;
  });
  const ready=await Promise.all(rows.map(async item=>{
    const id=await historyKey(item.selection);
    return {id,property:propertySummary(item.task),client:item.task.clientName,name:item.name,group:item.group,route:item.route,row:item.row,number:item.task.processNumber};
  }));
  const groups=groupCandidates(ready);
  return {groups,review,canSend,enabled:saved?.enabled===true,total:new Set(ready.map(r=>r.name)).size+review.length,today:paymentCalendarDay(now),config:saved?.payload,at:now.getTime()};
}
export type JudicialPreview=Awaited<ReturnType<typeof previewJudicial>>;

type Timing={startDate:string;hour:number;minute:number};
export function scheduleTime(t:Timing){
  return Date.parse(t.startDate+'T'+String(t.hour).padStart(2,'0')+':'+String(t.minute).padStart(2,'0')+':00-03:00');
}

export function scheduledPayload(input:unknown,keys:string[],id:string,now=Date.now()){
  const plan=settings({...settings(input),frequency:'selected-once',schedule:{keys,id}});
  if(!plan.enabled||!(scheduleTime(plan)>now))throw Error('Escolha uma data e hora futuras em Araguaína.');
  const payload=JSON.stringify(plan);
  if(payload.length>32000)throw Error('Reduza a seleção ou as orientações do agendamento.');
  return payload;
}

function connectionStatus(sender:string|undefined,pulse?:DocumentData){
  const ready=Boolean(sender&&pulse&&pulse.email===sender&&pulse.state!=='Desconectado'&&Date.now()-pulse.at<1200000);
  return {ready,scheduledSelection:pulse?.scheduledSelection,manualSelection:pulse?.manualSelection,
    realTest:pulse?.realTest,protocol:pulse?.protocol,quota:pulse?.quota,at:pulse?.at,state:pulse?.state};
}

export function watchScheduleConnection(sender:string,update:(state:ReturnType<typeof connectionStatus>)=>void){
  return onSnapshot(status,{includeMetadataChanges:true},snapshot=>{
    if(snapshot.metadata.fromCache||snapshot.metadata.hasPendingWrites)return;
    update(connectionStatus(sender,snapshot.data()));
  },()=>update(connectionStatus(sender)));
}

export function watchSchedule(id:string,at:number,update:(verified:boolean)=>void){
  let saved:DocumentData|undefined,pulse:DocumentData|undefined;
  function check(){
    const now=Date.now();
    update(Boolean(saved?.enabled&&saved.sender&&pulse&&pulse.email===saved.sender&&
      pulse.state==='Conectado'&&pulse.scheduledSelection===1&&pulse.protocol===2&&
      pulse.quota>0&&now-pulse.at<1200000&&now<at));
  }
  const stops=[config,status].map(ref=>{
    function receive(value?:DocumentData){
      if(ref===status)pulse=value;
      else{
        saved=undefined;
        try{
          const current=JSON.parse(value?.payload);
          if(current.frequency==='selected-once'&&current.schedule?.id===id&&scheduleTime(current)===at)saved=value;
        }catch{ /* Sem confirmação do servidor. */ }
      }
      check();
    }
    return onSnapshot(ref,{includeMetadataChanges:true},s=>{
      receive(s.metadata.fromCache||s.metadata.hasPendingWrites?undefined:s.data());
    },()=>receive());
  });
  const timer=setInterval(check,1000);
  return ()=>{clearInterval(timer);stops.forEach(stop=>stop());};
}

export async function gmailPanel(action:string,input:unknown,day:number,preview?:JudicialPreview){
  const user=auth.currentUser;
  if(!user?.email || !user.emailVerified) throw new Error('Entre com a conta Google verificada do administrador.');
  const sender=user.email.toLowerCase();
  if(action==='disable') await updateDoc(config,{enabled:false});
  if(action==='save'||action==='test'||action==='manual'){
    const value=settings(input);
    const keys=preview?.groups.flat().map(item=>item.id)??[];
    const picking=action==='save'&&value.enabled&&value.frequency==='once'&&keys.length>0;
    const scheduleId=picking?crypto.randomUUID():'';
    let payload=JSON.stringify(value);
    await runTransaction(accessDb,async tx=>{
      const current=(await tx.get(config)).data();
      const pulse=(await tx.get(status)).data();
      const connected=current?.sender===sender && pulse?.email===sender && pulse?.state!=='Desconectado' && Date.now()-pulse?.at<1200000;
      if(current?.sender && current.sender!==sender) throw Error('Use a conta remetente já vinculada para alterar os alertas.');
      if((action==='manual'||value.enabled)&&pulse?.protocol!==2)throw Error('Atualize o Código.gs e execute instalarFlowtask antes de usar a nova agenda.');
      if((action==='manual'||action==='test'||value.enabled)&&!connected) throw Error('Conecte a conta no Apps Script e atualize o painel.');
      if(action==='save'&&value.enabled&&value.frequency==='once'){
        if(!(scheduleTime(value)>Date.now()))throw Error('Escolha uma data e hora futuras em Araguaína.');
        if(picking){
          if(pulse?.scheduledSelection!==1||pulse.state!=='Conectado'||!(pulse.quota>0))
            throw Error('Confira a cota e atualize o Código.gs. Execute instalarFlowtask e atualize a conexão.');
          if(!preview?.canSend||current?.payload!==preview.config||preview.today!==paymentCalendarDay()||Date.now()-preview.at>300000)
            throw Error('Prévia vencida ou alterada. Atualize a lista e selecione novamente.');
          payload=scheduledPayload(input,keys,scheduleId);
        }
      }
      if(action==='manual'){
        if(pulse?.manualSelection!==1)throw Error('Atualize o Apps Script e aguarde a próxima verificação antes do envio manual.');
        if(!preview?.canSend||!preview.groups.length||current?.payload!==preview.config||preview.today!==paymentCalendarDay()||Date.now()-preview.at>300000)
          throw Error('Prévia vencida ou configuração alterada. Atualize os processos aptos.');
        const keys=preview.groups.flat().map(item=>item.id);
        payload=JSON.stringify({mode:'manual',selected:true,config:preview.config,today:preview.today,keys});
        if(payload.length>32000)throw Error('Selecione menos parcelas por envio.');
      }
      if(action==='test'||action==='manual'){
        const pending=(await tx.get(test)).data();
        if(pending && Date.now()-pending.at.toMillis()<queueLifetime) throw Error('Já existe uma solicitação na fila. Atualize o histórico em alguns minutos.');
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
  const stored=cfg?JSON.parse(cfg.payload):null;
  if(stored?.frequency==='selected-once')stored.frequency='once';
  return {viewer:auth.currentUser?.uid,...connectionStatus(cfg?.sender,pulse),sender:cfg?.sender||sender,registered:!!cfg,
    pending:!!queued&&Date.now()-queued.at.toMillis()<queueLifetime,
    config:cfg?{...stored,enabled:cfg.enabled}:null,
    users:users.docs.map(d=>d.data().email).filter(Boolean),
    history:logs.docs.map(d=>({...d.data(),route:JSON.parse(d.data().route)}))};
}

export async function previewRealTest(filter:TestRange){
  validateTestRange(filter);
  const saved=(await getDocFromServer(config)).data();
  if(!saved||saved.sender!==auth.currentUser?.email?.toLowerCase()) throw Error('Entre com a conta vinculada e salve os alertas antes do teste.');
  const [docs,stages]=await Promise.all([
    getDocsFromServer(query(collection(accessDb,'flowtaskProcesses'),where('task.category','==','Acordo Jurídico'))),
    getDocFromServer(doc(accessDb,'flowtaskSettings','stages'))
  ]);
  const now=new Date();
  const rows=docs.docs.flatMap(d=>testCandidates(d.id,d.data().task as ProcessTask,stages.data()?.stages,now,filter));
  const items=await Promise.all(rows.map(async ({id,key,row,task,approvalDate})=>({
    id,hash:await historyKey(key),row,approvalDate,number:task.processNumber,client:task.clientName,property:propertySummary(task)
  })));
  items.sort((a,b)=>a.row.days-b.row.days||String(a.number).localeCompare(String(b.number)));
  return {items,filter,config:saved.payload,today:paymentCalendarDay(now),at:now.getTime()};
}
export type TestPreview=Awaited<ReturnType<typeof previewRealTest>>;
export async function queueRealTest(preview:TestPreview,selected:string[],address:string){
  const sender=auth.currentUser?.email?.toLowerCase();
  if(!sender||!auth.currentUser?.emailVerified)throw Error('Entre com uma conta verificada.');
  const to=address.trim().toLowerCase();
  const routes:Record<number,{to:string[]}>=settings({hour:0,routes:{10:{to}}}).routes;
  const route=routes[10];
  if(route.to.length!==1||route.to[0]!==to)throw Error('Informe apenas um e-mail de teste.');
  const selection=preview.items.filter(i=>selected.includes(i.hash)).map(({id,hash})=>({id,hash}));
  if(!selection.length||selection.length>50||selection.length!==selected.length)throw Error('Selecione de 1 a 50 parcelas.');
  const payload=JSON.stringify({mode:'real-test',to,filter:preview.filter,config:preview.config,today:preview.today,selection});
  if(payload.length>32000)throw Error('Seleção muito grande. Reduza a quantidade de parcelas.');
  await runTransaction(accessDb,async tx=>{
    const current=(await tx.get(config)).data(),pulse=(await tx.get(status)).data(),pending=(await tx.get(test)).data();
    if(current?.sender!==sender||current.payload!==preview.config||Date.now()-preview.at>300000||preview.today!==paymentCalendarDay())
      throw Error('Atualize a consulta antes de confirmar o envio.');
    if(pulse?.email!==sender||pulse.realTest!==1||pulse.state==='Desconectado'||Date.now()-pulse.at>=1200000)
      throw Error('Atualize a conexão do Apps Script para testar com dados reais.');
    if(pending&&Date.now()-pending.at.toMillis()<queueLifetime)throw Error('Há uma solicitação pendente. Atualize o histórico.');
    tx.set(test,{sender,payload,day:10,id:'real-'+crypto.randomUUID(),at:serverTimestamp()});
  });
}

async function reservations(ids:string[]){
  const found=new Set<string>();
  for(let i=0;i<ids.length;i+=90){
    const reads=[];
    for(let j=i;j<Math.min(i+90,ids.length);j+=30){
      reads.push(getDocsFromServer(query(collection(status,'history'),where(documentId(),'in',ids.slice(j,j+30)))));
    }
    for(const snap of await Promise.all(reads))snap.forEach(d=>found.add(d.id));
  }
  return found;
}

export async function scheduledEmails(){
  const preview=await previewJudicial();
  const items=preview.groups.flat();
  const plan=preview.enabled&&preview.config?settings(JSON.parse(preview.config)):null;
  const schedule=plan?await projectSchedule(plan,items,preview.today,historyKey,reservations)
    :{time:'',batches:[],missing:0,expired:false,completed:false};
  return {...schedule,frequency:plan?.frequency,at:preview.at,today:preview.today,
    windows:futureWindows(items,preview.today,schedule.batches)};
}
