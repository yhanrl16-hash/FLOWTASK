import {activeImportedFinancials} from './importedFinancials';
import {calculateDistratoTotals} from './processCalculations';
import {confirmedDistratoCommentValues} from './distratoCommentValues';
import type {FinancialSummarySource} from './financialSummary';

/**
 * Confere a composição da Tela de Distrato para um processo importado do CSV.
 * NÃO converte IPTU legado não discriminado em lançamento tributário e NÃO
 * altera o provisionado importado: oferece somente uma prévia identificada
 * quando a própria origem fecha em centavos com a base do CSV.
 */
export function confirmedImportedDistratoAllocation(
 source:Pick<FinancialSummarySource,'category'|'adminCancellationData'|'distratoData'>,
){
 const imported=activeImportedFinancials(source.adminCancellationData||{});
 const confirmed=confirmedDistratoCommentValues(source);
 const d=source.distratoData;
 if(!imported||!confirmed||!d||typeof imported.distrato!=='number'||
    !Number.isFinite(imported.distrato)||imported.distrato<0)return undefined;
 const cents=(value:number)=>Math.round(value*100);
 const totals=calculateDistratoTotals(d);
 const baseCents=cents(totals.totalPaidAmount)-cents(totals.calculatedRetentionAmount);
 if(baseCents!==cents(imported.distrato))return undefined;
 return {...confirmed,base:baseCents/100,
  csvCosts:imported.costs,csvProvisioned:imported.provisioned,
  // Em particular, nunca utilizar iptuPendingAmount agregado e não confirmado
  // como substituto do IPTU registrado no fechamento contratual.
  legacyIptuUnverified:source.adminCancellationData?.iptuPendingAmount};
}
