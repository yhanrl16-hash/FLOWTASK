import type {ProcessTask} from '../types';
import {findDuplicateReviewPairs} from './processDuplicateReview';

/** Executado pelo aplicativo aberto, não por um serviço em segundo plano. */
export const DUPLICATE_AUDIT_INTERVAL_MS=30*60*1000;
export const DUPLICATE_AUDIT_ENABLED_KEY='flowtask_duplicate_audit_enabled_v1';
export const DUPLICATE_AUDIT_SNAPSHOT_KEY='flowtask_duplicate_audit_snapshot_v1';
export const DUPLICATE_AUDIT_DISMISSED_KEY='flowtask_duplicate_audit_dismissed_v1';

export type DuplicateAuditSnapshot={
 checkedAt:string;
 pairCount:number;
 veryHighCount:number;
 affectedProcessNumbers:string[];
 fingerprint:string;
};

/** Relatório somente leitura: nunca altera cadastros nem confirma duplicidades. */
export function buildDuplicateAuditSnapshot(tasks:readonly ProcessTask[],now=new Date()):DuplicateAuditSnapshot{
 const pairs=findDuplicateReviewPairs(tasks);
 const fingerprint=pairs.map(pair=>[pair.first.id,pair.second.id].sort().join(':')).sort().join('|');
 const affectedProcessNumbers=[...new Set(pairs.flatMap(pair=>[
  pair.first.processNumber,pair.second.processNumber
 ].filter(Boolean)))].sort();
 return {checkedAt:now.toISOString(),pairCount:pairs.length,
  veryHighCount:pairs.filter(pair=>pair.confidence==='muito alta').length,
  affectedProcessNumbers,fingerprint};
}

/** Não dispara centenas de verificações ao receber atualizações em tempo real. */
export function periodicDuplicateAuditDue(previous:DuplicateAuditSnapshot|null,now=Date.now()):boolean{
 if(!previous)return true;
 const last=Date.parse(previous.checkedAt);
 return !Number.isFinite(last)||last>now||now-last>=DUPLICATE_AUDIT_INTERVAL_MS;
}

/** Só é permitido excluir um candidato real sem descartar a prioridade de preservação. */
export function validateDuplicateDeletion(
 tasks:readonly ProcessTask[],targetId:string,retainedId:string
):{allowed:boolean;reason:string}{
 if(!targetId||!retainedId||targetId===retainedId)
  return {allowed:false,reason:'Selecione processos distintos para exclusão e preservação.'};
 const pair=findDuplicateReviewPairs(tasks).find(item=>
  (item.first.id===targetId&&item.second.id===retainedId)||
  (item.second.id===targetId&&item.first.id===retainedId)
 );
 if(!pair)return {allowed:false,reason:'Os processos não formam mais um par suspeito. Refaça a conferência.'};
 if(pair.preservation.recommendedId===targetId)
  return {allowed:false,reason:'Este é o processo recomendado para preservação por possuir mais histórico. Preserve-o e revise o outro registro.'};
 return {allowed:true,reason:''};
}
