import type {DistratoScreenData,ProcessTask} from '../types';
import {calculateDistratoTotals,calculateRetentionForTarget} from './processCalculations';
import {validateMixedRetention,validateFixedRetention,resolveRetentionCalculationMode} from './retentionBreakdown';
const cents=(v:number)=>Math.round(v*100);
type Recommendation={mode:'percentage'|'fixed';percentage:number;retentionAmount:number;balance:number;totalPercentage:number};
export type AdminRetentionSuggestion={status:'ok'|'unavailable'|'suggestion';reason:string;recommendation?:Recommendation};
/** Advisory only: never save, change debts, drop additional discounts or hide a negative balance. */
export function adminRetentionSuggestion(category:ProcessTask['category'],data:Partial<DistratoScreenData>):AdminRetentionSuggestion|null{
 if(category!=='Distrato Unilateral')return null;
 const current=calculateDistratoTotals(data);
 const paid=cents(current.totalPaidAmount),debt=cents(current.outstandingDebtAmount),retained=cents(current.calculatedRetentionAmount);
 if(![paid,debt,retained,current.balanceDueAmount].every(Number.isFinite)||paid<=0)return {status:'unavailable',reason:'Informe uma base de valor pago válida para calcular a retenção sugerida.'};
 const cap=Math.floor(paid/2);
 const negative=cents(current.balanceDueAmount)>0;
 if(!negative&&retained<=Math.round(paid/2))return {status:'ok',reason:'Retenção preferencial de até 50% do total pago. O saldo atual não está negativo.'};
 if(debt>paid)return {status:'unavailable',reason:'IPTU e custas superam o total pago mesmo com retenção de 0%. Confira os débitos; não é possível zerar o saldo apenas reduzindo a retenção.'};
 const desired=Math.min(cap,paid-debt);
 const fixed=data.retentionMode==='fixed';
 const target=(paid-debt-desired)/100;
 let percentage:number, next:Partial<DistratoScreenData>;
 if(fixed){
  if(validateFixedRetention(current.totalPaidAmount,desired/100))return {status:'unavailable',reason:'O valor fixo sugerido está fora dos limites da base.'};
  percentage=desired/paid*100;
  next={...data,fixedRetentionAmount:desired/100};
 }else{
  const result=calculateRetentionForTarget(data,target);
  if(!result||validateMixedRetention(current.totalPaidAmount,result.percentage,data.retentionEntries,resolveRetentionCalculationMode(data)==='subtotal'))return {status:'unavailable',reason:'Não foi possível atingir o saldo desejado mantendo as retenções adicionais e as fórmulas oficiais. Confira a composição.'};
  percentage=result.percentage;
  next={...data,retentionPercentage:percentage};
 }
 const result=calculateDistratoTotals(next);
 if(![result.calculatedRetentionAmount,result.totalToReceive,result.balanceDueAmount].every(Number.isFinite)||cents(result.balanceDueAmount)!==0||cents(result.totalToReceive)!==cents(target)||cents(result.calculatedRetentionAmount)>cap)return {status:'unavailable',reason:'A simulação não fecha em centavos com as fórmulas atuais. Confira a composição.'};
 return {status:'suggestion',reason:negative?'A retenção atual, somada ao IPTU e às custas, deixa saldo negativo.':'A retenção atual ultrapassa a referência preferencial de 50%.',recommendation:{mode:fixed?'fixed':'percentage',percentage,retentionAmount:result.calculatedRetentionAmount,balance:result.totalToReceive,totalPercentage:result.calculatedRetentionAmount/current.totalPaidAmount*100}};
}
