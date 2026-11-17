import type {ProcessTask,Stage} from '../types';
import {assessProcessDuplicate,duplicateReviewKeys,findDuplicateProcesses,findSimilarProcesses} from './processDuplicateGuard';
import {adviseDuplicatePreservation,processMovementEvidence,type DuplicatePreservationAdvice} from './processDuplicatePreservation';

/** Revisão somente leitura, ordenada por força de evidência. */
export type DuplicateReviewPair={
 first:ProcessTask;
 second:ProcessTask;
 reasons:string[];
 differences:string[];
 score:number;
 matchedFields:number;
 confidence:'muito alta'|'alta'|'moderada';
 requiresBlock:boolean;
 preservation:DuplicatePreservationAdvice;
};

/** Índice por venda, contrato/CCI, matrícula, obra+quadra/lote e processo.
 * Evita comparações quadráticas entre processos sem relação plausível.
 * Apenas correspondências fortes impedem importação; suspeitas são informativas.
 */
export function findDuplicateReviewPairs(
 tasks:readonly ProcessTask[],
 stages:readonly Pick<Stage,'id'|'name'>[]=[]
):DuplicateReviewPair[]{
 const byKey=new Map<string,ProcessTask[]>();
 const pairs:DuplicateReviewPair[]=[];
 const checked=new Set<string>();
 for(const task of tasks){
  const keys=duplicateReviewKeys(task);
  const candidates=new Map<string,ProcessTask>();
  for(const key of keys)for(const previous of byKey.get(key)||[])candidates.set(previous.id,previous);
  for(const previous of candidates.values()){
   if(previous.id===task.id)continue;
   const pairKey=[previous.id,task.id].sort().join('\u0000');
   if(checked.has(pairKey))continue;
   checked.add(pairKey);
   const assessment=assessProcessDuplicate(task,previous);
   if(!assessment)continue;
   const sameNumber=Boolean(task.processNumber?.trim()&&previous.processNumber?.trim()&&
    task.processNumber.trim().toUpperCase()===previous.processNumber.trim().toUpperCase());
   pairs.push({first:previous,second:task,...assessment,
    preservation:adviseDuplicatePreservation(previous,task),
    requiresBlock:assessment.requiresBlock||sameNumber});
  }
  for(const key of keys)byKey.set(key,[...(byKey.get(key)||[]),task]);
 }
 return pairs.sort((a,b)=>b.score-a.score||
  b.matchedFields-a.matchedFields||
  (a.first.processNumber||'').localeCompare(b.first.processNumber||'')||
  (a.second.processNumber||'').localeCompare(b.second.processNumber||''));
}

/** Evita importar identidades já confirmadas. Suspeitas parciais são exibidas
 * na prévia sem bloquear todo o lote nem alterar registros existentes. */
export function importedDuplicateReview(
 incoming:readonly ProcessTask[],
 existing:readonly ProcessTask[]
):{blockedIds:Set<string>;details:string[]}{
 const blockedIds=new Set<string>();
 const details:string[]=[];
 for(const task of incoming){
  const matched=findSimilarProcesses(task,existing);
  for(const match of matched.slice(0,5)){
   if(match.requiresBlock)blockedIds.add(task.id);
   const retained=processMovementEvidence(match.task);
   details.push((match.requiresBlock?'Bloqueado':'Conferir')+': '+
    task.processNumber+' / '+match.task.processNumber+' — índice '+
    match.score+'/100, '+match.matchedFields+' dados coincidentes: '+match.reasons.join(', ')+
    (retained.score>0?'. Preservar o histórico existente em '+match.task.processNumber+
      ': '+retained.reasons.join('; '):'')+
    '. Nunca substituir o processo existente por um registro importado sem revisão.');
  }
 }
 for(const pair of findDuplicateReviewPairs(incoming)){
  if(pair.requiresBlock){blockedIds.add(pair.first.id);blockedIds.add(pair.second.id);}
  details.push((pair.requiresBlock?'Bloqueado':'Conferir')+': '+
   pair.first.processNumber+' / '+pair.second.processNumber+' — índice '+
   pair.score+'/100, '+pair.matchedFields+' dados coincidentes: '+pair.reasons.join(', ')+
   '. '+pair.preservation.rationale);
 }
 return {blockedIds,details:[...new Set(details)]};
}
