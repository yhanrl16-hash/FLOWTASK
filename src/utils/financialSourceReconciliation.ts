import {confirmedDistratoCommentValues} from './distratoCommentValues';
import {buildFinancialSummary} from './financialSummary';
import type {FinancialSummarySource} from './financialSummary';

const cents=(value:number)=>Math.round(value*100);

/**
 * Auditoria somente leitura de duas origens FINANCEIRAS distintas.
 * O saldo informado na Tela de Distrato só é usado como referência se
 * seus campos já fecham matematicamente entre si (sem valores presumidos).
 * Nunca recalcula nem substitui um valor salvo na área administrativa.
 */
export function auditRefundOrigin(source:FinancialSummarySource){
 const confirmed=confirmedDistratoCommentValues(source);
 if(!confirmed)return null;
 const summary=buildFinancialSummary(source);
 if(summary.importedFinancials)return null; // Em importação ativa, a fonte vigente é o CSV.
 const differenceCents=cents(summary.provisioned)-cents(confirmed.provisioned);
 if(differenceCents===0)return null;
 const currentIptu=summary.allocationRows.find(item=>item.number===1)?.amount||0;
 const currentCosts=summary.allocationRows.find(item=>item.number===2)?.amount||0;
 return {
  sourceProvisioned:confirmed.provisioned,
  calculatedProvisioned:summary.provisioned,
  difference:differenceCents/100,
  originalIptu:confirmed.iptu,
  currentIptu,
  originalCosts:confirmed.costs,
  currentCosts,
  missingOriginalIptu:cents(confirmed.iptu)>0&&cents(currentIptu)===0,
 };
}
