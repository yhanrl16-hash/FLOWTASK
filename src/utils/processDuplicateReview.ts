import type {ProcessTask,Stage} from '../types';
import {duplicateIdentityKeys,findDuplicateProcesses} from './processDuplicateGuard';

/** Revisão somente de leitura: nunca remove, mescla ou modifica registros. */
export type DuplicateReviewPair={
 first:ProcessTask;
 second:ProcessTask;
 reasons:string[];
};

const processNumberKey=(value:string)=>value.trim().toUpperCase();

/** Usa a mesma regra de identidade do cadastro em vez de criar critérios paralelos.
 * Indexa candidatos por identidade para evitar comparar todos contra todos.
 */
export function findDuplicateReviewPairs(
 tasks:readonly ProcessTask[],
 stages:readonly Pick<Stage,'id'|'name'>[]=[]
):DuplicateReviewPair[]{
 const byKey=new Map<string,ProcessTask[]>();
 const pairs:DuplicateReviewPair[]=[];
 const checked=new Set<string>();
 for(const task of tasks){
  const keys=[
   ...duplicateIdentityKeys(task),
   ...(task.processNumber?.trim()?['process-number:'+processNumberKey(task.processNumber)]:[])
  ];
  const candidates=new Map<string,ProcessTask>();
  for(const key of keys)for(const previous of byKey.get(key)||[])candidates.set(previous.id,previous);
  for(const previous of candidates.values()){
   if(previous.id===task.id)continue;
   const pairKey=[previous.id,task.id].sort().join('\u0000');
   if(checked.has(pairKey))continue;
   checked.add(pairKey);
   const reasons=findDuplicateProcesses(task,[previous],stages)[0]?.reasons||[];
   if(task.processNumber?.trim()&&processNumberKey(task.processNumber)===processNumberKey(previous.processNumber))
    reasons.push('Mesmo número de processo');
   if(reasons.length)pairs.push({first:previous,second:task,reasons:[...new Set(reasons)]});
  }
  for(const key of keys)byKey.set(key,[...(byKey.get(key)||[]),task]);
 }
 return pairs.sort((a,b)=>a.first.processNumber.localeCompare(b.first.processNumber)||
  a.second.processNumber.localeCompare(b.second.processNumber));
}

export function importedDuplicateReview(
 incoming:readonly ProcessTask[],
 existing:readonly ProcessTask[]
):{blockedIds:Set<string>;details:string[]}{
 const blockedIds=new Set<string>();
 const details:string[]=[];
 for(const task of incoming){
  const match=findDuplicateProcesses(task,existing)[0];
  if(match){
   blockedIds.add(task.id);
   details.push(task.processNumber+' coincide com '+match.task.processNumber+': '+match.reasons.join(', '));
  }
 }
 for(const pair of findDuplicateReviewPairs(incoming)){
  blockedIds.add(pair.first.id);
  blockedIds.add(pair.second.id);
  details.push(pair.first.processNumber+' / '+pair.second.processNumber+': '+pair.reasons.join(', '));
 }
 return {blockedIds,details:[...new Set(details)]};
}
