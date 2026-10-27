import {collection,doc,getDocsFromServer,runTransaction} from 'firebase/firestore';
import {accessDb} from './accountAccess';
import type {ProcessTask} from '../types';
import {allocateProcessIdentities} from '../utils/processIdentity';
const processes=collection(accessDb,'flowtaskProcesses');
const sequences=collection(accessDb,'flowtaskProcessSequences');
const clean=(task:ProcessTask):ProcessTask=>JSON.parse(JSON.stringify(task));
/** One transaction reserves sequence and creates the whole batch. Failed writes consume no numbers. */
export async function createProcessesWithIdentity(incoming:ProcessTask[],actor:string,forceNew=true):Promise<ProcessTask[]>{
 if(!incoming.length||incoming.length>100||new Set(incoming.map(t=>t.id)).size!==incoming.length)throw Error('Lote de identificação inválido (1 a 100 processos distintos).');
 const snapshot=await getDocsFromServer(processes);
 const existing=snapshot.docs.flatMap(d=>d.data().task?[d.data().task as ProcessTask]:[]);
 const year=Number(new Intl.DateTimeFormat('en',{timeZone:'America/Araguaina',year:'numeric'}).format(new Date()));
 return runTransaction(accessDb,async tx=>{
  const counterRef=doc(sequences,String(year)),counter=await tx.get(counterRef);
  const refs=incoming.map(task=>doc(processes,task.id));
  const current=await Promise.all(refs.map(ref=>tx.get(ref)));
  if(current.some(row=>row.exists()))throw Error('Um registro já existe ou foi importado em outra sessão. Atualize a prévia.');
  const result=allocateProcessIdentities(incoming,existing,Number(counter.data()?.lastNumber)||0,year,actor,forceNew);
  for(let i=0;i<result.tasks.length;i++)tx.set(refs[i],{task:clean(result.tasks[i]),updatedAt:new Date().toISOString()});
  tx.set(counterRef,{year,lastNumber:result.lastNumber,updatedAt:new Date().toISOString()});
  return result.tasks;
 });
}
/** Re-read each historical row before changing only its name, number and audit. */
export async function standardizeExistingProcesses(actor:{name:string;role:string}):Promise<number>{
 if(actor.role!=='Administrador')throw Error('Somente administradores podem padronizar processos.');
 const snapshot=await getDocsFromServer(processes);
 const existing=snapshot.docs.flatMap(d=>d.data().task?[d.data().task as ProcessTask]:[]).sort((a,b)=>a.openedAt.localeCompare(b.openedAt)||a.id.localeCompare(b.id));
 const year=Number(new Intl.DateTimeFormat('en',{timeZone:'America/Araguaina',year:'numeric'}).format(new Date()));
 let changed=0;
 for(let offset=0;offset<existing.length;offset+=100){
  changed+=await runTransaction(accessDb,async tx=>{
   const counterRef=doc(sequences,String(year)),counter=await tx.get(counterRef);
   const refs=existing.slice(offset,offset+100).map(task=>doc(processes,task.id));
   const snapshots=await Promise.all(refs.map(ref=>tx.get(ref)));
   const current=snapshots.flatMap(s=>s.exists()?[s.data().task as ProcessTask]:[]);
   const result=allocateProcessIdentities(current,existing,Number(counter.data()?.lastNumber)||0,year,actor.name);
   let count=0;
   for(const task of result.tasks){const prior=current.find(t=>t.id===task.id)!;if(task.taskName!==prior.taskName||task.processNumber!==prior.processNumber){tx.update(doc(processes,task.id),{task:clean(task),updatedAt:new Date().toISOString()});count++;}}
   tx.set(counterRef,{year,lastNumber:result.lastNumber,updatedAt:new Date().toISOString()});
   return count;
  });
 }
 return changed;
}
