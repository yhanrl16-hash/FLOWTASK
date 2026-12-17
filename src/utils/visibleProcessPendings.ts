import {atFinancialProgramming} from './exportStagePolicy';
import {isExportCompletenessPending} from './exportCompletenessPendings';
import type {PendingItem,ProcessTask,Stage} from '../types';
import {afterApproval,ensureJudicialPaymentCategoryPending,ensurePostApprovalPendings,stageReviewMode} from './postApprovalRequirements';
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
  item.id!==APPROVAL_FORWARDING_PENDING_ID&&!isExportCompletenessPending(item.id)&&!/^Exportação\s*—\s*preencher\b/i.test(item.description||'')&&
  (atFinancialProgramming(task,stages)||!(/^(?:post-approval:payment-data:|tax-control:register-iptu-debts)/.test(item.id)||/^(?:Informar data e número do processo de pagamento|Completar dados de pagamento|Definir parcelas e vencimentos|Lançar os débitos de IPTU no Controle de Tributos)\b/i.test(item.description||'')))&&
  (item.status==='pendente'||item.status==='em_andamento')),
  ...(forwarding?[forwarding]:[])];
 return [...new Map(items.map(item=>[item.id,item] as const)).values()];
}
