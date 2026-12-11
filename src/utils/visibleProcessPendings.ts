import type {PendingItem,ProcessTask,Stage} from '../types';
import {afterApproval,ensureJudicialPaymentCategoryPending,ensurePostApprovalPendings,stageReviewMode} from './postApprovalRequirements';
import {exportCompletenessPendings} from './exportCompletenessPendings';
import {pendingsWithSavedReview} from './reviewPendings';
import {APPROVAL_FORWARDING_PENDING_ID,visibleApprovalForwardingPending} from './approvalForwardingPending';

/** Mesma projeção somente leitura da aba Pendências do processo. */
export function visibleProcessPendings(task:ProcessTask,stages:Stage[],now=new Date().toISOString()):PendingItem[]{
 const mode=stageReviewMode(task,stages);
 const reviewTask=mode==='payment'||mode==='settlement'||mode==='final'
  ?ensurePostApprovalPendings(task,now)
  :afterApproval(task,stages)&&mode!=='inactive'?ensureJudicialPaymentCategoryPending(task,now):task;
 const forwarding=mode==='approval'?visibleApprovalForwardingPending(task,stages):null;
 const items=[...pendingsWithSavedReview(reviewTask,stages).filter(item=>
  item.id!==APPROVAL_FORWARDING_PENDING_ID&&(item.status==='pendente'||item.status==='em_andamento')),
  ...(forwarding?[forwarding]:[]),...exportCompletenessPendings(task,stages,new Date(now))];
 return [...new Map(items.map(item=>[item.id,item] as const)).values()];
}
