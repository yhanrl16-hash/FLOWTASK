import {collection,doc,runTransaction} from 'firebase/firestore';
import {accessDb} from './accountAccess';
import {hasProcessPermission,type AccountProfile} from './accessPolicy';
import {completeProcessRecord} from '../utils/processCompletion';
import type {ProcessTask,Stage} from '../types';
export async function completeSharedProcess(id:string,stages:Stage[],actor:AccountProfile|null):Promise<ProcessTask>{
 if(!actor||!hasProcessPermission(actor,'approve'))throw Error('Sem permissão para concluir processos.');
 return runTransaction(accessDb,async tx=>{
  const ref=doc(collection(accessDb,'flowtaskProcesses'),id),snapshot=await tx.get(ref);
  if(!snapshot.exists())throw Error('O processo foi excluído.');
  const current=snapshot.data().task as ProcessTask;
  const updated=completeProcessRecord(current,stages,actor);
  if(updated!==current)tx.update(ref,{task:JSON.parse(JSON.stringify(updated)),updatedAt:new Date().toISOString()});
  return updated;
 });
}
