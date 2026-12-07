import type {ProcessTask,ProcessPaymentEntry} from '../types';
import {processPaymentSources,type PaymentSourceRow} from './processPaymentSources';

const sum=(entries:readonly ProcessPaymentEntry[])=>entries.filter(e=>e.status!=='cancelado'&&Number.isSafeInteger(e.amountCents)&&e.amountCents>0).reduce((n,e)=>n+e.amountCents,0);
export function paymentBudget(sources:readonly PaymentSourceRow[],entries:readonly ProcessPaymentEntry[]){
 const limitCents=sources.reduce((n,s)=>n+s.amountCents,0),registeredCents=sum(entries);
 return {limitCents,registeredCents,remainingCents:Math.max(0,limitCents-registeredCents),excessCents:Math.max(0,registeredCents-limitCents)};
}
export function paymentBudgetIssue(sources:readonly PaymentSourceRow[],before:readonly ProcessPaymentEntry[],after:readonly ProcessPaymentEntry[],priorSources:readonly PaymentSourceRow[]=sources):string|null{
 const old=paymentBudget(priorSources,before),next=paymentBudget(sources,after);
 if(after.some(e=>e.status!=='cancelado'&&(!Number.isSafeInteger(e.amountCents)||e.amountCents<=0)&&!before.some(p=>p.id===e.id&&p.amountCents===e.amountCents&&p.status===e.status)))return 'Informe valores positivos válidos em centavos.';
 if(next.excessCents>old.excessCents)return 'A soma dos pagamentos ultrapassa o valor lançado no processo. Confira o saldo disponível.';
 if(next.excessCents>0&&after.some(e=>e.status!=='cancelado'&&!before.some(p=>p.id===e.id&&p.status!=='cancelado'&&p.amountCents>=e.amountCents)))return 'Há pagamentos acima do limite do processo. Reduza ou exclua registros antes de acrescentar valores.';
 const ids=new Set([...sources.map(s=>s.id),...after.map(e=>e.sourceId).filter((id):id is string=>!!id)]);
 for(const id of ids){
  const amount=sources.find(s=>s.id===id)?.amountCents??0,previous=priorSources.find(s=>s.id===id)?.amountCents??0;
  const used=sum(after.filter(e=>e.sourceId===id)),oldUsed=sum(before.filter(e=>e.sourceId===id));
  if(Math.max(0,used-amount)>Math.max(0,oldUsed-previous))return 'O valor ultrapassa o saldo da parcela de origem ou o cronograma mudou.';
 }
 return null;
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
