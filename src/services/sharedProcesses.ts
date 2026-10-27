import {createProcessesWithIdentity} from './processIdentity';
import {appendProcessRemittance,validateRemittance} from '../utils/processRemittance';
import {canEditProcess} from './accessPolicy';
import type {AccountProfile} from './accessPolicy';
import type {ProcessRemittance,RemittanceDestination} from '../types';
import {collection,deleteDoc,doc,getDocs,getDocsFromServer,onSnapshot,writeBatch,runTransaction} from 'firebase/firestore';
import {accessDb} from './accountAccess';
import type {ProcessTask} from '../types';

const processes=collection(accessDb,'flowtaskProcesses');
const clean=(task:ProcessTask):ProcessTask=>JSON.parse(JSON.stringify(task));
export function watchSharedProcesses(next:(tasks:ProcessTask[])=>void,fail:(error:Error)=>void){
 return onSnapshot(processes,snapshot=>{
  next(snapshot.docs.flatMap(d=>{
   const data=d.data();
   return data.task && typeof data.task.id==='string'?[data.task as ProcessTask]:[];
  }));
 },fail);
}
export async function saveSharedProcess(task:ProcessTask, existing=false, actor=task.currentAssignee||'Cadastro'){
 const payload={task:clean(task),updatedAt:new Date().toISOString()};
 if(existing){
  // A stale editor cannot erase a remittance committed by another session.
  await runTransaction(accessDb,async tx=>{
   const ref=doc(processes,task.id),snapshot=await tx.get(ref);
   if(!snapshot.exists())throw new Error('O processo foi excluído em outra sessão.');
   const current=snapshot.data().task as ProcessTask;
   const serverRemittances=current.remittances||[];
   const routingIds=new Set([...serverRemittances.map(row=>row.id),...(current.auditLogs||[]).filter(row=>(row.action==='Responsáveis por função'||row.action==='Padronização de identificação'||row.action==='Edição de identificação'||row.action==='Conclusão registrada')).map(row=>row.id)]);
   const preserveCompletion=current.completionRegistration&&payload.task.completionRegistration?.registeredAt!==current.completionRegistration.registeredAt?{completionRegistration:current.completionRegistration,currentStageId:current.currentStageId,currentStageStartedAt:current.currentStageStartedAt,currentStageDeadlineAt:current.currentStageDeadlineAt,timers:current.timers,history:current.history}:{};
   const auditLogs=[...(current.auditLogs||[]).filter(row=>routingIds.has(row.id)),...(payload.task.auditLogs||[]).filter(row=>!routingIds.has(row.id))];
   tx.update(ref,{...payload,task:clean({...payload.task,...preserveCompletion,taskName:current.taskName,processNumber:current.processNumber,standardProcessNumber:current.standardProcessNumber,workflowParticipants:current.workflowParticipants,...(serverRemittances.length?{remittances:serverRemittances}:{}),auditLogs})});
  });
 }else{
  return (await createProcessesWithIdentity([task],actor,true))[0];
 }
}
export async function deleteSharedProcess(id:string,archive?:{user:string;timestamp:string;excludeDemo:boolean}){
 const ref=doc(processes,id);
 if(!archive||archive.excludeDemo){await deleteDoc(ref);return;}
 await runTransaction(accessDb,async tx=>{
  const current=await tx.get(ref);
  if(!current.exists())throw new Error('O processo já não existe na base oficial.');
  const task=current.data().task as ProcessTask;
  const archiveRef=doc(collection(accessDb,'flowtaskDeletedProcesses'));
  tx.set(archiveRef,{task:clean(task),deletedBy:archive.user,deletedAt:archive.timestamp});
  tx.delete(ref);
 });
}
export async function migrateLocalProcesses(tasks:ProcessTask[]){
 const snapshot=await getDocs(processes);
 const ids=new Set(snapshot.docs.map(d=>d.id));
 const unique=Array.from(new Map(tasks.filter(t=>t.id).map(t=>[t.id,t])).values());
 const missing=unique.filter(t=>!ids.has(t.id));
 for(let i=0;i<missing.length;i+=100)await createProcessesWithIdentity(missing.slice(i,i+100),'Importação de processos locais');
 return {added:missing.length,skipped:unique.length-missing.length};
}

/** Deletes the shared process collection in batches. A failed batch leaves the
 * remaining records intact and throws so the UI never reports false success. */
export async function clearSharedProcesses(archive?:{user:string;excludeDemoIds:Set<string>}){
 let removed=0;
 for(let pass=0;pass<5;pass++){
 const snapshot=await getDocsFromServer(processes);
 if(snapshot.empty)return removed;
 for(let i=0;i<snapshot.docs.length;i+=300){
  const batch=writeBatch(accessDb);
  for(const entry of snapshot.docs.slice(i,i+150)){
   const task=entry.data().task as ProcessTask|undefined;
   if(archive&&task&&!archive.excludeDemoIds.has(task.id))batch.set(doc(collection(accessDb,'flowtaskDeletedProcesses')),{task:clean(task),deletedBy:archive.user,deletedAt:new Date().toISOString()});
   batch.delete(entry.ref);
  }
  await batch.commit();
  removed+=Math.min(150,snapshot.docs.length-i);
 }
 }
 const remaining=await getDocsFromServer(processes);
 if(!remaining.empty)throw new Error(`A limpeza não foi concluída: ${remaining.size} documentos ainda existem no Firestore.`);
 return removed;
}

/** Releitura transacional: não sobrescreve edição concorrente nem recria processo excluído. */
export async function forwardSharedProcesses(ids:string[],destination:RemittanceDestination,notes:string,actor:AccountProfile,batchId:string):Promise<ProcessTask[]>{
 validateRemittance(ids,destination,notes);
 if(!canEditProcess(actor))throw Error('Sem permissão para encaminhar processos.');
 if(!batchId)throw Error('Identificador de remessa inválido.');
 const sentAt=new Date().toISOString();
 return runTransaction(accessDb,async tx=>{
  const snapshots=await Promise.all(ids.map(id=>tx.get(doc(processes,id))));
  const updated=snapshots.map(snap=>{
   if(!snap.exists()||!snap.data().task)throw Error('Um dos processos foi excluído. Atualize a lista antes de encaminhar.');
   const task=snap.data().task as ProcessTask;
   const entry:ProcessRemittance={id:batchId+'-'+task.id,batchId,destination,notes:notes.trim(),sentAt,sentById:actor.id,sentBy:actor.name};
   return appendProcessRemittance(task,entry);
  });
  for(let i=0;i<updated.length;i++)tx.update(snapshots[i].ref,{task:clean(updated[i]),updatedAt:sentAt});
  return updated;
 });
}
