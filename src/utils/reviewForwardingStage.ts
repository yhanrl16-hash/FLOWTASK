import type {Stage,ProcessTask} from '../types';
import {pendingsWithSavedReview} from './reviewPendings';
import {APPROVAL_FORWARDING_PENDING_ID} from './approvalForwardingPending';
import {PROCESS_FOLDER_PATH_PENDING_ID} from './processFolderPathPending';

const reviewQueueNames=['aguardando aprovacao'];
export function reviewForwardingStage(stages:readonly Stage[]):Stage|undefined{
 const normalized=(name:string)=>name.trim().toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'');
 for(const name of reviewQueueNames){
  const matches=stages.filter(stage=>normalized(stage.name)===name);
  if(matches.length===1)return matches[0];
 }
 return undefined;
}

export function reviewCorrectionStage(stages:readonly Stage[]):Stage|undefined{
 const matches=stages.filter(stage=>stage.name.trim().normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase()==='aguardando correcao'&&!stage.isFinal&&!stage.isCanceled);
 return matches.length===1?matches[0]:undefined;
}
/** Exclude only technical attachment/path and forwarding-time requirements.
 * Document CONTENT checks, CAPYS, blocks and other active pending items remain relevant. */
export function reviewCorrectionPendings(task:ProcessTask){
 return pendingsWithSavedReview(task).filter(p=>{
  if(p.status!=='pendente'&&p.status!=='em_andamento')return false;
  if(p.id===APPROVAL_FORWARDING_PENDING_ID||p.id===PROCESS_FOLDER_PATH_PENDING_ID)return false;
  if(p.id.startsWith('review-pending:'))return true;
  const description=p.description.normalize('NFD').replace(/[\u0300-\u036f]/g,'').trim().toLowerCase().replace(/[.!]+$/,'');
  return !/^(?:documentos? anexos?|documentos? nao anexados?|anexar (?:o |os )?documentos?|informar data e hora do encaminhamento para aprovacao)$/.test(description);
 });
}
export function savedReviewForwardingOffer(task:ProcessTask,stages:readonly Stage[]){
 const pendings=reviewCorrectionPendings(task);
 const kind=pendings.length?'correction':'approval';
 const destination=kind==='correction'?reviewCorrectionStage(stages):reviewForwardingStage(stages);
 return {kind,destination,pendings};
}
