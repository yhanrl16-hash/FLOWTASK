import { additionalRevenueTotal,administrativeChargeSummary } from './administrativeCharges';
import {allowedCostItems} from '../services/formCatalog';
import type { RefundDeduction, AdditionalRevenue, AdministrativeCancellationData, DistratoScreenData, SettlementAgreementData, ProcessCategory } from '../types';
const cents=(value=0)=>Math.round(Math.max(0,Number.isFinite(value)?value:0)*100);
export function calculateRefundBalance(base: number, deductions: RefundDeduction[], additionalRevenues: AdditionalRevenue[] = [],automaticCharges=0) {
  const baseCents = Math.round(base * 100);
  const deductionCents = deductions.filter(item=>!item.includedInCharges).reduce((sum, item) => sum + cents(item.amount), 0) + Math.round(additionalRevenueTotal(additionalRevenues, true) * 100)+cents(automaticCharges);
  return { deductionsTotal: deductionCents / 100, finalAmount: (baseCents - deductionCents) / 100 };
}
export function getAdministrativeRefund(task: {category?:ProcessCategory;agreementData?:Partial<SettlementAgreementData>;distratoData?:Partial<DistratoScreenData>;adminCancellationData?:Partial<AdministrativeCancellationData>}) {
  const raw=task.adminCancellationData||{};
  const admin={...raw,costRevenueItems:task.category?allowedCostItems(raw.costRevenueItems||[],task.category):raw.costRevenueItems||[],iptuRevenueItems:task.category?allowedCostItems(raw.iptuRevenueItems||[],task.category):raw.iptuRevenueItems||[]};
  const base = admin.refundBaseAmount ?? (task.category==='Acordo Jurídico' ? task.agreementData?.netAmountToReceive : undefined) ?? task.distratoData?.totalToReceive ?? Math.max(0, (admin.provisionedAmount || 0) - (admin.retainedAmount || 0));
  const fiscal=administrativeChargeSummary(admin);
  const chargeItems=[{label:'IPTU calculado com taxa administrativa',amount:fiscal.iptuAmount},{label:'Custas de cartório e demais custas',amount:fiscal.costsAmount},{label:'Custas de IPTU',amount:admin.iptuCostsAmount||0},{label:'Taxa de lixo',amount:admin.wasteFeeProportionalAmount||0},{label:'Taxa de vistoria',amount:task.category==='Distrato Bilateral'?0:admin.inspectionCost||0}].map(item=>({...item,amount:cents(item.amount)/100})).filter(item=>item.amount>0);
  const grossCents=chargeItems.reduce((sum,item)=>sum+cents(item.amount),0);
  // A base vinda do distrato/acordo já pode conter débitos: abatemos apenas o complemento.
  const fromDistrato=task.category!=='Acordo Jurídico'&&task.distratoData?.totalToReceive!==undefined&&(admin.refundBaseAmount===undefined||cents(base)===cents(task.distratoData.totalToReceive));
  const fromAgreement=task.category==='Acordo Jurídico'&&(admin.refundBaseAmount===undefined||cents(base)===cents(task.agreementData?.netAmountToReceive));
  const includedIptu=fromDistrato?cents(task.distratoData?.outstandingIptuAmount):fromAgreement?cents(task.agreementData?.iptuWithheldAmount):0;
  const includedCosts=fromDistrato?cents(task.distratoData?.outstandingSaleCostsAmount):0;
  const grossIptu=cents(fiscal.iptuAmount);const grossCosts=grossCents-grossIptu;
  const alreadyIncludedCents=Math.min(grossIptu,includedIptu)+Math.min(grossCosts,includedCosts);
  const automaticCharges=(grossCents-alreadyIncludedCents)/100;
  return { base,chargeItems,chargesGross:grossCents/100,chargesAlreadyIncluded:alreadyIncludedCents/100,automaticCharges,...calculateRefundBalance(base,admin.refundDeductions||[],admin.additionalRevenues||[],automaticCharges) };
}
