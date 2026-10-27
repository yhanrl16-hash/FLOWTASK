import {canEditProcess,type AccountProfile} from './accessPolicy';
import {standardTaskName,officialProcessNumber,sequenceMaximum} from '../utils/processIdentity';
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

/** Explicit identity command. General/stale form saves cannot overwrite its result. */
export async function changeProcessIdentity(taskId:string,input:{taskName:string;processNumber:string;expectedName:string;expectedNumber:string;reset?:boolean},actor:AccountProfile|null):Promise<ProcessTask>{
 if(!canEditProcess(actor)||!actor)throw Error('Sem permissão para editar nomes.');
 const snapshot=await getDocsFromServer(processes);
 const existing=snapshot.docs.flatMap(d=>d.data().task?[d.data().task as ProcessTask]:[]);
 const year=Number(new Intl.DateTimeFormat('en',{timeZone:'America/Araguaina',year:'numeric'}).format(new Date()));
 return runTransaction(accessDb,async tx=>{
  const ref=doc(processes,taskId),snap=await tx.get(ref);
  if(!snap.exists())throw Error('O processo foi excluído.');
  const current=snap.data().task as ProcessTask;
  if(current.taskName!==input.expectedName||current.processNumber!==input.expectedNumber)throw Error('A identificação mudou em outra sessão. Atualize o processo antes de editar.');
  const sameNumber=input.processNumber.trim()===current.processNumber.trim();
  const resetNameOnly=input.reset&&officialProcessNumber(current.processNumber)&&current.processNumber===current.processNumber.trim().toUpperCase()&&(!current.standardProcessNumber||current.standardProcessNumber===current.processNumber)&&!existing.some(task=>task.id!==taskId&&task.processNumber===current.processNumber);
  if((!input.reset&&sameNumber)||resetNameOnly){
   const taskName=(input.reset?standardTaskName(current):input.taskName).trim();
   if(!taskName||taskName.length>500)throw Error('Informe um nome com até 500 caracteres.');
   const now=new Date().toISOString(),processNumber=current.processNumber;
   const updated={...current,taskName,standardProcessNumber:current.standardProcessNumber||(officialProcessNumber(processNumber)?processNumber:undefined),auditLogs:[...current.auditLogs,...(taskName!==current.taskName?[{id:'identity-edit-'+crypto.randomUUID(),taskId,processNumber,timestamp:now,user:actor.name,action:input.reset?'Padronização de identificação':'Edição de identificação',previousValue:processNumber+' | '+current.taskName,newValue:processNumber+' | '+taskName,details:'Nome atualizado sem alterar valores ou demais dados.'}]:[])]};
   tx.update(ref,{task:clean(updated),updatedAt:now});return updated;
  }
  const counterRef=doc(sequences,String(year)),counter=await tx.get(counterRef);
  const maximum=Math.max(Number(counter.data()?.lastNumber)||0,sequenceMaximum(existing,year));
  const defaults=allocateProcessIdentities([current],existing,maximum,year,actor.name).tasks[0];
  const taskName=(input.reset?standardTaskName(current):input.taskName).trim();
  const processNumber=(input.reset?defaults.processNumber:input.processNumber).trim().toUpperCase();
  if(!taskName||taskName.length>500)throw Error('Informe um nome com até 500 caracteres.');
  if(!/^[A-Z0-9][A-Z0-9._-]{0,79}$/.test(processNumber))throw Error('Identificador: use até 80 letras, números, pontos, hífens ou sublinhados.');
  if(existing.some(task=>task.id!==taskId&&task.processNumber.trim().toUpperCase()===processNumber))throw Error('Este número já pertence a outro processo.');
  const numberRef=doc(collection(accessDb,'flowtaskProcessNumbers'),processNumber),reservation=await tx.get(numberRef);
  if(reservation.exists()&&reservation.data().processId!==taskId)throw Error('Este número já foi reservado por outro processo.');
  const standardProcessNumber=current.standardProcessNumber||(officialProcessNumber(current.processNumber)?current.processNumber:defaults.processNumber);
  const nextCounter=Math.max(maximum,sequenceMaximum([{processNumber},{processNumber:standardProcessNumber}],year));
  const otherYears=[...new Set([processNumber,standardProcessNumber].flatMap(code=>{const match=code.match(/^PROC-(\d{4})-\d{4,}$/);return match&&Number(match[1])!==year?[Number(match[1])]:[];}))];
  const otherCounters=await Promise.all(otherYears.map(async otherYear=>{const ref=doc(sequences,String(otherYear)),snapshot=await tx.get(ref);return {ref,year:otherYear,lastNumber:Math.max(Number(snapshot.data()?.lastNumber)||0,sequenceMaximum(existing,otherYear),sequenceMaximum([{processNumber},{processNumber:standardProcessNumber}],otherYear))};}));
  const now=new Date().toISOString();
  const changed=current.taskName!==taskName||current.processNumber!==processNumber;
  const updated={...current,taskName,processNumber,standardProcessNumber,auditLogs:[...current.auditLogs,...(changed?[{id:'identity-edit-'+crypto.randomUUID(),taskId,processNumber,timestamp:now,user:actor.name,action:input.reset?'Padronização de identificação':'Edição de identificação',previousValue:current.processNumber+' | '+current.taskName,newValue:processNumber+' | '+taskName,details:'Nome e identificador atualizados, preservando os demais dados.'}]:[])]};
  for(const other of otherCounters)tx.set(other.ref,{year:other.year,lastNumber:other.lastNumber,updatedAt:now});
  tx.set(numberRef,{processId:taskId,processNumber});
  tx.set(counterRef,{year,lastNumber:nextCounter,updatedAt:now});
  tx.update(ref,{task:clean(updated),updatedAt:now});
  return updated;
 });
}
