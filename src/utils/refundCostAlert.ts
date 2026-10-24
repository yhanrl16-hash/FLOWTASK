import type {buildFinancialSummary} from './financialSummary';

/** Pure informational comparison; does not recalculate or block any refund. */
export function refundCostAlert(summary:Pick<ReturnType<typeof buildFinancialSummary>,'base'|'chargeItems'>){
 const cents=(amount:number)=>Math.round((Number.isFinite(amount)?amount:0)*100);
 const refundCents=cents(summary.base);
 const costsCents=summary.chargeItems
  .filter(item=>item.label!=='IPTU calculado com taxa administrativa')
  .reduce((sum,item)=>sum+Math.max(0,cents(item.amount)),0);
 return {
  show:costsCents>0&&refundCents<costsCents,
  refund:refundCents/100,
  costs:costsCents/100,
  difference:Math.max(0,costsCents-refundCents)/100,
 };
}
