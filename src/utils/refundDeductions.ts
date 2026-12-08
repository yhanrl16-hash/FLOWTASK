import {hasExplicitZeroRetention} from './processCalculations';
import {isOutsideClientResponsibility} from './revenueResponsibility';
import {activeImportedFinancials} from './importedFinancials';
import {resolveMaintenanceFinancialAllocation} from './maintenanceAdminSynchronization';
import {canonicalDistratoAllocation,reconcileCalculatedDistrato} from './canonicalDistratoAllocation';
import { additionalRevenueTotal,administrativeChargeSummary,administrativeCostItems } from './administrativeCharges';
import {allowedCostItems} from '../services/formCatalog';
import type { RefundDeduction, AdditionalRevenue, AdministrativeCancellationData, DistratoScreenData, SettlementAgreementData, ProcessCategory, InstallmentMaintenanceData } from '../types';
const cents=(value=0)=>Math.round(Math.max(0,Number.isFinite(value)?value:0)*100);
export function calculateRefundBalance(base: number, deductions: RefundDeduction[], additionalRevenues: AdditionalRevenue[] = [],automaticCharges=0,saleDate='') {
  const baseCents = Math.round(base * 100);
  const deductionCents = deductions.filter(item=>!item.includedInCharges).reduce((sum, item) => sum + cents(item.amount), 0) + Math.round(additionalRevenueTotal(additionalRevenues, true,saleDate) * 100)+cents(automaticCharges);
  const rawBalanceCents=baseCents-deductionCents;
  // Provisionado é o valor a RESTITUIR, portanto nunca pode ser negativo.
  // Guardar o saldo contábil bruto separadamente para conferência, sem criar
  // pagamento negativo nem apagar os abatimentos originais.
  return {
    deductionsTotal:deductionCents/100,
    accountingBalance:rawBalanceCents/100,
    finalAmount:Math.max(0,rawBalanceCents)/100,
  };
}
export function getAdministrativeRefund(task: {category?:ProcessCategory;agreementData?:Partial<SettlementAgreementData>;distratoData?:Partial<DistratoScreenData>;adminCancellationData?:Partial<AdministrativeCancellationData>;installmentMaintenance?:InstallmentMaintenanceData}) {
  const raw=task.adminCancellationData||{};
  const admin={...raw,costRevenueItems:task.category?allowedCostItems(raw.costRevenueItems||[],task.category):raw.costRevenueItems||[],iptuRevenueItems:task.category?allowedCostItems(raw.iptuRevenueItems||[],task.category):raw.iptuRevenueItems||[]};
  const base = admin.refundBaseAmount ?? (task.category==='Acordo Jurídico' ? task.agreementData?.netAmountToReceive : undefined) ?? task.distratoData?.totalToReceive ?? Math.max(0, (admin.provisionedAmount || 0) - (admin.retainedAmount || 0));
  const fiscal=administrativeChargeSummary(admin);
  const chargeItems=[{label:'IPTU calculado com taxa administrativa',amount:cents(fiscal.iptuAmount)/100},...administrativeCostItems(admin,task.category)].filter(item=>item.amount>0);
  const grossCents=chargeItems.reduce((sum,item)=>sum+cents(item.amount),0);
  // A base vinda do distrato/acordo já pode conter débitos: abatemos apenas o complemento.
  const fromDistrato=task.category!=='Acordo Jurídico'&&task.distratoData?.totalToReceive!==undefined&&(admin.refundBaseAmount===undefined||cents(base)===cents(task.distratoData.totalToReceive));
  const fromAgreement=task.category==='Acordo Jurídico'&&(admin.refundBaseAmount===undefined||cents(base)===cents(task.agreementData?.netAmountToReceive));
  const includedIptu=fromDistrato?cents(task.distratoData?.outstandingIptuAmount):fromAgreement?cents(task.agreementData?.iptuWithheldAmount):0;
  const includedCosts=fromDistrato?cents(task.distratoData?.outstandingSaleCostsAmount):0;
  const grossIptu=cents(fiscal.iptuAmount);
  const currentCosts=grossCents-grossIptu;
  const otherRevenues=admin.additionalRevenues||[];
  // Reconcilia o lançamento legado somente quando a rubrica e o saldo
  // de custas do distrato coincidem, admitindo até dois centavos a maior no
  // total gravado. A diferença permanece na base e segue para conferência.
  const legacyIptuCosts=otherRevenues.filter(item=>item.discountFromRefund&&
    !isOutsideClientResponsibility(item,admin.saleDate)&&
    (item.costTypeId==='iptu-cost'||(!item.costTypeId&&/^custas?\s+(?:(?:de|do)\s+)?iptu$/i.test(item.description?.trim()||''))));
  const legacyCostCents=legacyIptuCosts.reduce((sum,item)=>sum+cents(item.amount),0);
  const legacyCostDifference=includedCosts-currentCosts-legacyCostCents;
  const reconciledCosts=!activeImportedFinancials(admin)&&legacyCostCents>0&&
    legacyCostDifference>=0&&legacyCostDifference<=2?legacyIptuCosts:[];
  const reconciledCostCents=reconciledCosts.length?legacyCostCents:0;
  if(reconciledCostCents)chargeItems.push({label:'Custas de IPTU já incluídas no distrato',amount:reconciledCostCents/100});
  const unreconciledCostDifference=reconciledCosts.length?legacyCostDifference/100:0;
  const grossCosts=currentCosts+reconciledCostCents;
  const alreadyIncludedCents=Math.min(grossIptu,includedIptu)+Math.min(grossCosts,includedCosts);
  const automaticCharges=(grossIptu+grossCosts-alreadyIncludedCents)/100;
  // As duas primeiras linhas antigas com os valores exatos representam as alocações de IPTU e custas.
  const effectiveDeductions=(admin.refundDeductions||[]).map((item,index)=>({...item,includedInCharges:item.includedInCharges||((index===0&&grossIptu>0&&cents(item.amount)===grossIptu)||(index===1&&grossCosts>0&&cents(item.amount)===grossCosts))}));
  const balance=calculateRefundBalance(base,effectiveDeductions,otherRevenues.filter(item=>!reconciledCosts.includes(item)),automaticCharges,admin.saleDate);
  const allocationRows=[{number:1,label:'IPTU com taxa administrativa',amount:grossIptu/100},{number:2,label:'Soma das custas',amount:grossCosts/100},{number:3,label:'Provisionado do cliente',amount:balance.finalAmount}];
  const canonical=canonicalDistratoAllocation(task);
  if(canonical){
    // A Tela de Distrato contém a base após retenção e desconta exatamente
    // uma vez o IPTU e as custas declarados. Essa distribuição prevalece
    // sobre valores históricos do CSV e rascunhos da Manutenção; o snapshot
    // original continua em admin.importedFinancials para auditoria.
    const effective=reconcileCalculatedDistrato(task)??task.distratoData;
    const noRetention=!!effective&&hasExplicitZeroRetention(effective);
    const originalIptu=noRetention?0:cents(effective?.outstandingIptuAmount),originalCosts=noRetention?0:cents(effective?.outstandingSaleCostsAmount);
    const uncoveredIptu=Math.max(0,originalIptu-cents(canonical.iptu)),uncoveredCosts=Math.max(0,originalCosts-cents(canonical.costs));
    const accountingBalance=noRetention?canonical.provisioned:(cents(effective?.totalPaidAmount)-cents(effective?.calculatedRetentionAmount)-originalIptu-originalCosts)/100;
    return {
      base:canonical.base,chargeItems,effectiveDeductions:noRetention?effectiveDeductions.map(item=>({...item,includedInCharges:true})):effectiveDeductions,
      allocationRows:[
       {number:1,label:'IPTU em aberto — Tela de Distrato',amount:canonical.iptu},
       {number:2,label:'Soma das custas — Tela de Distrato',amount:canonical.costs},
       {number:3,label:'Provisionado do cliente — Tela de Distrato',amount:canonical.provisioned},
      ],
      allocationBase:canonical.base,reconciledCosts:[] as AdditionalRevenue[],
      unreconciledCostDifference:0,
      chargesGross:grossCents/100,
      chargesAlreadyIncluded:(cents(canonical.iptu)+cents(canonical.costs))/100,
      automaticCharges:0,
      deductionsTotal:(cents(canonical.iptu)+cents(canonical.costs))/100,
      accountingBalance,finalAmount:canonical.provisioned,
      uncoveredCharges:{iptu:uncoveredIptu/100,costs:uncoveredCosts/100,total:(uncoveredIptu+uncoveredCosts)/100},
      importedFinancials:activeImportedFinancials(admin),
    };
  }
  const linked=resolveMaintenanceFinancialAllocation(task);
  if(linked){
    // A Manutenção controla o PLANEJAMENTO de pagamentos. Não cria
    // IPTU por competência nem substitui o comprovante original de custas.
    // A soma é validada em centavos contra todas as parcelas salvas.
    const amount=(n:number)=>n/100;
    const rows=[
      {number:1,label:'IPTU previsto — Manutenção de parcelas',amount:amount(linked.iptuCents)},
      {number:2,label:'Custas previstas — Manutenção de parcelas',amount:amount(linked.costsCents)},
      {number:3,label:'Provisionado do cliente — Manutenção de parcelas',amount:amount(linked.refundCents)},
    ];
    return {base:amount(linked.totalCents),chargeItems,effectiveDeductions,
      allocationRows:rows,allocationBase:amount(linked.totalCents),
      reconciledCosts:[] as AdditionalRevenue[],unreconciledCostDifference:0,
      chargesGross:grossCents/100,chargesAlreadyIncluded:0,
      automaticCharges:0,deductionsTotal:amount(linked.iptuCents+linked.costsCents),
      accountingBalance:amount(linked.refundCents),finalAmount:amount(linked.refundCents),
      importedFinancials:activeImportedFinancials(admin)};
  }
  const imported=activeImportedFinancials(admin);
  if(imported){
    const accountingBalance=imported.provisioned??0;
    const finalAmount=Math.max(0,Math.round(accountingBalance*100))/100;
    return {base:imported.distrato??0,chargeItems,effectiveDeductions,allocationRows:[...allocationRows.slice(0,2),{number:3,label:imported.provisionedStatus||'Provisionado informado no CSV',amount:finalAmount}],allocationBase:imported.distrato??0,reconciledCosts:[] as AdditionalRevenue[],unreconciledCostDifference:0,chargesGross:grossCents/100,chargesAlreadyIncluded:0,automaticCharges:0,deductionsTotal:0,accountingBalance,finalAmount,importedFinancials:imported};
  }
  return { base,chargeItems,effectiveDeductions,allocationRows,allocationBase:(cents(base)+alreadyIncludedCents)/100,reconciledCosts,unreconciledCostDifference,chargesGross:(grossIptu+grossCosts)/100,chargesAlreadyIncluded:alreadyIncludedCents/100,automaticCharges,...balance,importedFinancials:undefined };
}
