import type {ProcessTask,ProcessPaymentEntry} from '../types';
import {processPaymentSources,type PaymentSourceRow} from './processPaymentSources';

const sum=(entries:readonly ProcessPaymentEntry[])=>entries.filter(e=>e.status!=='cancelado'&&Number.isSafeInteger(e.amountCents)&&e.amountCents>0).reduce((n,e)=>n+e.amountCents,0);
export function paymentBudget(sources:readonly PaymentSourceRow[],entries:readonly ProcessPaymentEntry[]){
 const limitCents=sources.reduce((n,s)=>n+s.amountCents,0),registeredCents=sum(entries);
 return {limitCents,registeredCents,remainingCents:Math.max(0,limitCents-registeredCents),excessCents:Math.max(0,registeredCents-limitCents)};
}
export function paymentBudgetIssue(sources:readonly PaymentSourceRow[],before:readonly ProcessPaymentEntry[],after:readonly ProcessPaymentEntry[],_priorSources:readonly PaymentSourceRow[]=sources):string|null{
 // O orçamento original é referência de conferência, não teto de lançamento.
 // Preservar validação de valores e impedir novos vínculos a origens inexistentes.
 if(after.some(e=>e.status!=='cancelado'&&(!Number.isSafeInteger(e.amountCents)||e.amountCents<=0)&&!before.some(p=>p.id===e.id&&p.amountCents===e.amountCents&&p.status===e.status)))return 'Informe valores positivos válidos em centavos.';
 for(const e of after){
  if(e.status==='cancelado'||!e.sourceId||sources.some(s=>s.id===e.sourceId))continue;
  if(!before.some(p=>p.id===e.id&&p.sourceId===e.sourceId))return 'A parcela de origem não está mais disponível. Confira o vínculo.';
 }
 return null;
}
/** Warning only; total and per-source excess are independent, never added together. */
export function paymentExcessIncrease(sources:readonly PaymentSourceRow[],before:readonly ProcessPaymentEntry[],after:readonly ProcessPaymentEntry[]){
 const totalBefore=paymentBudget(sources,before).excessCents,totalAfter=paymentBudget(sources,after).excessCents;
 const sourceExcesses=sources.flatMap(s=>{
  const previous=Math.max(0,sum(before.filter(e=>e.sourceId===s.id))-s.amountCents);
  const next=Math.max(0,sum(after.filter(e=>e.sourceId===s.id))-s.amountCents);
  return next>previous?[{sourceId:s.id,parcel:s.parcel,excessCents:next}]:[];
 });
 return {increased:totalAfter>totalBefore||sourceExcesses.length>0,totalExcessCents:totalAfter,sourceExcesses};
}
/** Preserve actual settlements. A scheduled row whose date passed is not proof of settlement. */
export function paymentDeletionIssue(before:readonly ProcessPaymentEntry[],after:readonly ProcessPaymentEntry[]):string|null{
 for(const row of before){
  if(row.status==='pago'&&!after.some(e=>e.id===row.id&&e.status==='pago'))return 'Pagamento liquidado não pode ser excluído nem cancelado sem estorno formal.';
 }
 return null;
}
export function assertProcessPaymentBudget(previous:ProcessTask,next:ProcessTask){
 const before=previous.paymentEntries||[],after=next.paymentEntries||[];
 const deletion=paymentDeletionIssue(before,after);if(deletion)throw Error(deletion);
 if(!before.length&&!after.length)return;
 const sources=processPaymentSources(next),prior=processPaymentSources(previous);
 const issue=paymentBudgetIssue(sources,before,after,prior);if(issue)throw Error(issue);
}
