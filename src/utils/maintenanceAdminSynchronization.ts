import {validateConfirmedGroup} from './confirmedMaintenanceGroups';
import type {AdministrativeCancellationData,DistratoScreenData,SettlementAgreementData,InstallmentMaintenanceData,ProcessTask} from '../types';
import {simulateInstallmentMaintenance} from './installmentMaintenance';
import {resolvePaymentAllocations,updatePaymentAllocation} from './paymentAllocations';
import {canonicalDistratoAllocation} from './canonicalDistratoAllocation';

/**
 * Alocação planejada, oriunda da Manutenção de parcelas.
 *
 * 1ª parcela = IPTU previsto; 2ª = custas previstas; demais = restituição.
 * A classificação só é permitida com as duas primeiras parcelas FIXADAS;
 * sem isso a manutenção é uma simulação genérica (não é prova de IPTU).
 * Não altera lançamentos por exercício, custas de cartório, CSV ou obrigações.
 */
export type MaintenanceFinancialAllocation={
 maintenanceUpdatedAt:string;
 sourceFingerprint:string;
 totalCents:number;
 iptuCents:number;
 costsCents:number;
 refundCents:number;
};

/** Identidade dos lançamentos que afetam os cálculos. Não inclui o espelho
 * para que seu próprio armazenamento não invalide a confirmação de origem. */
export function maintenanceFinanceFingerprint(source:{
 category?:ProcessTask['category'];
 distratoData?:Partial<DistratoScreenData>;
 agreementData?:Partial<SettlementAgreementData>;
 adminCancellationData?:Partial<AdministrativeCancellationData>;
}):string{
 const admin=source.adminCancellationData||{};
 const number=(value:number|undefined)=>typeof value==='number'&&Number.isFinite(value)?value:0;
 const list=<T,>(value:T[]|undefined)=>value||[];
 const usesPeriod=number(admin.iptuBaseValue)>0||Boolean(admin.iptuRevenueItems?.length)||
  number(admin.wasteFeeAnnualAmount)>0;
 return JSON.stringify({
  category:source.category,
  distrato:source.distratoData?{
   paidPrincipalAmount:source.distratoData.paidPrincipalAmount,
   totalPaidAmount:source.distratoData.totalPaidAmount,
   retentionPercentage:source.distratoData.retentionPercentage,
   retentionEntries:source.distratoData.retentionEntries,
   calculatedRetentionAmount:source.distratoData.calculatedRetentionAmount,
   outstandingIptuAmount:source.distratoData.outstandingIptuAmount,
   outstandingSaleCostsAmount:source.distratoData.outstandingSaleCostsAmount,
   totalToReceive:source.distratoData.totalToReceive,
  }:undefined,
  agreement:source.agreementData?{
   netAmountToReceive:source.agreementData.netAmountToReceive,
   iptuWithheldAmount:source.agreementData.iptuWithheldAmount,
  }:undefined,
  admin:{
   refundBaseAmount:admin.refundBaseAmount,
   refundDeductions:list(admin.refundDeductions),
   iptuBaseValue:number(admin.iptuBaseValue),
   iptuAdminRate:usesPeriod?number(admin.iptuAdminRate):0,
   iptuYearDivisor:usesPeriod?(admin.iptuYearDivisor??360):360,
   iptuStartDate:usesPeriod?(admin.iptuStartDate||''):'',
   iptuRevenueItems:list(admin.iptuRevenueItems),
   iptuPendingAmount:number(admin.iptuPendingAmount),
   legacyIptuConfirmed:admin.legacyIptuConfirmed===true,
   iptuCostsAmount:number(admin.iptuCostsAmount),
   costRevenueItems:list(admin.costRevenueItems),
   cartorioCostsAmount:number(admin.cartorioCostsAmount),
   inspectionCost:number(admin.inspectionCost),
   wasteFeeAnnualAmount:number(admin.wasteFeeAnnualAmount),
   wasteFeeProportionalAmount:number(admin.wasteFeeProportionalAmount),
   additionalRevenues:list(admin.additionalRevenues),
   saleDate:admin.saleDate||'',
   calculationDate:usesPeriod?(admin.calculationDate||''):'',
   importedFinancials:admin.importedFinancials,
  }
 });
}
const cents=(value:number)=>Math.round(value*100);

/** Recalcula e verifica TODAS as linhas, inclusive as parcelas livres. */
export function getMaintenanceFinancialParts(data:InstallmentMaintenanceData){
 if(!data||data.count<3||!data.fixedCents||
  !Object.hasOwn(data.fixedCents,1)||!Object.hasOwn(data.fixedCents,2))return undefined;
 const checked=simulateInstallmentMaintenance(data.totalAmount,data.count,data.fixedCents);
 if(checked.sumCents!==checked.totalCents||data.rows?.length!==checked.rows.length)return undefined;
 for(let i=0;i<checked.rows.length;i++){
  const actual=data.rows[i],expected=checked.rows[i];
  if(!actual||actual.number!==expected.number||
   actual.amountCents!==expected.amountCents||actual.isFixed!==expected.isFixed)return undefined;
 }
 const first=checked.rows[0].amountCents,second=checked.rows[1].amountCents;
 const rest=checked.totalCents-first-second;
 if(rest<0)return undefined;
 return {totalCents:checked.totalCents,iptuCents:first,costsCents:second,refundCents:rest};
}
export function resolveMaintenanceFinancialAllocation(source:{
 category?:ProcessTask['category'];
 distratoData?:Partial<DistratoScreenData>;
 agreementData?:Partial<SettlementAgreementData>;
 adminCancellationData?:Partial<AdministrativeCancellationData>;
 installmentMaintenance?:InstallmentMaintenanceData;
}):MaintenanceFinancialAllocation|undefined{
 if(source.category!=='Distrato Unilateral'&&source.category!=='Distrato Bilateral')return undefined;
 const saved=source.adminCancellationData?.maintenanceFinancialAllocation;
 const maintenance=source.installmentMaintenance;
 if(!saved||!maintenance||maintenance.updatedAt!==saved.maintenanceUpdatedAt||
   maintenanceFinanceFingerprint(source)!==saved.sourceFingerprint)return undefined;
 try{
  const live=getMaintenanceFinancialParts(maintenance);
  if(!live||Object.entries(live).some(([key,value])=>saved[key as keyof typeof live]!==value))return undefined;
  return saved;
 }catch{return undefined;}
}

/**
 * Sincronização atômica: a manutenção e o espelho ADM são salvos em um único
 * ProcessTask, sem lançamento financeiro adicional. Os montantes planejados
 * em Pagamentos são metadados, NÃO representam agendamento confirmado.
 */
export function synchronizeMaintenanceToAdmin(task:ProcessTask,data:InstallmentMaintenanceData):ProcessTask{
 if(data.groupsOnly){
  const groups=data.groups||[];
  if(new Set(groups.map(g=>g.id)).size!==groups.length)throw Error('Identificadores de simulação duplicados.');
  for(const g of groups){validateConfirmedGroup(g);const s=g.simulation;const v=simulateInstallmentMaintenance(s.totalAmount,s.count,s.fixedCents);if(!g.title.trim()||!g.recipient.trim()||!g.purpose.trim()||s.rows.length!==v.rows.length||s.rows.some((r,i)=>r.number!==v.rows[i].number||r.amountCents!==v.rows[i].amountCents||r.isFixed!==v.rows[i].isFixed))throw Error('Grupo de manutenção inválido.');}
  return {...task,installmentMaintenanceGroups:groups};
 }
 const valid=simulateInstallmentMaintenance(data.totalAmount,data.count,data.fixedCents);
 if(data.rows?.length!==valid.rows.length||data.rows.some((row,i)=>
  row.number!==valid.rows[i].number||row.amountCents!==valid.rows[i].amountCents||
   row.isFixed!==valid.rows[i].isFixed))throw new Error('As parcelas salvas não conferem com a distribuição calculada.');
 const updated:ProcessTask={...task,installmentMaintenance:data};
 const parts=getMaintenanceFinancialParts(data);
 const canonical=canonicalDistratoAllocation(task);
 if(canonical&&parts&&(
   parts.totalCents!==cents(canonical.base)||
   parts.iptuCents!==cents(canonical.iptu)||
   parts.costsCents!==cents(canonical.costs)||
   parts.refundCents!==cents(canonical.provisioned)
  )){
  throw new Error('As parcelas da Manutenção divergem da Tela de Distrato salva. A 1ª deve ser o IPTU, a 2ª as custas e o saldo restante a restituição. Confira e atualize os valores na origem antes de salvar.');
 }
 if((task.category!=='Distrato Unilateral'&&task.category!=='Distrato Bilateral')||!parts){
  // Se a distribuição deixar de identificar as rubricas, o espelho anterior
  // não pode continuar aparentando estar atualizado.
  if(task.adminCancellationData?.maintenanceFinancialAllocation){
   updated.adminCancellationData={...task.adminCancellationData};
   delete updated.adminCancellationData.maintenanceFinancialAllocation;
  }
  return updated;
 }
 const admin={...task.adminCancellationData} as AdministrativeCancellationData;
 admin.refundBaseAmount=parts.totalCents/100;
 admin.provisionedRefundAmount=parts.refundCents/100;
 admin.maintenanceFinancialAllocation={
  ...parts,
  maintenanceUpdatedAt:data.updatedAt,
  sourceFingerprint:maintenanceFinanceFingerprint({...task,adminCancellationData:admin}),
 };
 updated.adminCancellationData=admin;
 const allocations=resolvePaymentAllocations(task);
 const entries=[
  ['iptu',parts.iptuCents],['costs',parts.costsCents],['provisioned',parts.refundCents]
 ] as const;
 let planned=allocations;
 for(const [key,value] of entries){
  const previous=allocations[key];
  planned=updatePaymentAllocation(planned,key,{
   paymentDate:previous?.paymentDate||'',
   paymentProcessNumber:previous?.paymentProcessNumber||'',
   amount:value/100,
   // Valores editados invalidam a aprovação de programação anterior.
   scheduleConfirmed:previous?.scheduleConfirmed===true&&cents(previous.amount??-1)===value,
  });
 }
 updated.paymentAllocations=planned;
 return updated;
}

/** Editar os lançamentos da aba ADM invalida o planejamento anterior até
 * nova conferência das parcelas. Nunca apaga o arquivo original do CSV. */
export function withoutStaleMaintenanceAllocation(
 task:Pick<ProcessTask,'category'|'distratoData'|'agreementData'|'installmentMaintenance'>,
 admin:AdministrativeCancellationData
):AdministrativeCancellationData{
 if(!admin.maintenanceFinancialAllocation)return admin;
 const fingerprint=maintenanceFinanceFingerprint({...task,adminCancellationData:admin});
 if(fingerprint===admin.maintenanceFinancialAllocation.sourceFingerprint)return admin;
 const updated={...admin};
 delete updated.maintenanceFinancialAllocation;
 return updated;
}
