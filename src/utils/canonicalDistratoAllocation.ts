import {calculateDistratoTotals,hasExplicitZeroRetention} from './processCalculations';
import {resolvePaymentAllocations,updatePaymentAllocation} from './paymentAllocations';
import type {ProcessTask,DistratoScreenData,AdministrativeCancellationData} from '../types';
import {administrativeChargeSummary,administrativeCostItems,additionalRevenueTotal} from './administrativeCharges';
import {allowedCostItems} from '../services/formCatalog';
import type {PaymentAllocations} from './paymentAllocations';
import {normalizeSaleDate,revenueYear} from './revenueResponsibility';
import {distratoRetentionBase,distratoFruition,fixedEntryAmount,totalRetentionPercent,resolveRetentionCalculationMode} from './retentionBreakdown';

const cents=(value:number)=>Math.round(value*100);
const finiteNonnegative=(value:unknown):value is number=>
 typeof value==='number'&&Number.isFinite(value)&&value>=0;

/** Com ficha fiscal completa e data válida, o cálculo vigente prevalece sobre
 * cópias manuais antigas. Sem elementos suficientes, preservar o valor manual. */
export function distratoIptuSync(task: Pick<ProcessTask,'category'|'adminCancellationData'>, data?: Partial<DistratoScreenData>){
 const admin=task.adminCancellationData;
 const fiscal=admin&&administrativeChargeSummary({...admin,iptuRevenueItems:allowedCostItems(admin.iptuRevenueItems||[],task.category)});
 const calculated=fiscal?.hasCalculatedSource?fiscal.iptuAmount:undefined;
 const stored=data?.outstandingIptuAmount??0;
 const manual=data?.outstandingIptuSource==='manual'||(data?.outstandingIptuSource!=='calculated'&&stored>0);
 const verified=Boolean(fiscal?.hasCalculatedSource&&fiscal.iptu.daysElapsed>0&&!fiscal.iptu.error&&normalizeSaleDate(admin?.saleDate)&&fiscal.iptu.itemResults.filter(item=>!item.isCost).every(item=>revenueYear(item)!==undefined&&finiteNonnegative(item.amount)));
 const source=manual&&!verified?'manual' as const:calculated!==undefined||data?.outstandingIptuSource==='calculated'?'calculated' as const:undefined;
 const amount=source==='manual'?stored:calculated??(source==='calculated'?0:stored);
 const difference=manual&&calculated!==undefined?Math.abs(cents(stored)-cents(calculated))/100:0;
 return {amount,source,calculated,difference};
}

type LinkedChargesSource={category?:ProcessTask['category'];adminCancellationData?:Partial<AdministrativeCancellationData>};
/** Soma da segunda parcela; sem usar previsão, CSV agregado ou saldo do próprio Distrato. */
export function distratoCostsSync(task:LinkedChargesSource,data?:Partial<DistratoScreenData>){
 const admin=task.adminCancellationData;
 const linked=task.category==='Distrato Unilateral'||task.category==='Distrato Bilateral';
 const items=linked&&admin?administrativeCostItems({...admin,costRevenueItems:allowedCostItems(admin.costRevenueItems||[],task.category!),iptuRevenueItems:allowedCostItems(admin.iptuRevenueItems||[],task.category!)},task.category):[];
 const total=items.reduce((sum,item)=>sum+cents(item.amount),0)/100;
 const calculated=total>0||data?.outstandingSaleCostsSource==='calculated'&&linked?total:undefined;
 const stored=data?.outstandingSaleCostsAmount??0;
 // Preservar valores manuais/legados positivos. Um legado igual ao total pode
 // adotar o vínculo sem mudar o valor; divergências requerem escolha explícita.
 const manual=data?.outstandingSaleCostsSource==='manual'||(data?.outstandingSaleCostsSource!=='calculated'&&stored>0&&(calculated===undefined||cents(stored)!==cents(calculated)));
 const source=manual?'manual' as const:calculated!==undefined?'calculated' as const:undefined;
 const amount=manual?stored:calculated??stored;
 return {amount,source,calculated,difference:manual&&calculated!==undefined?Math.abs(cents(stored)-cents(calculated))/100:0,items};
}

/** Aplicar somente a fonte vinculada, mantendo os insumos originais e a fórmula oficial. */
export function withLinkedDistratoCosts<T extends Partial<DistratoScreenData>>(task:LinkedChargesSource,data:T):T{
 const sync=distratoCostsSync(task,data);
 if(sync.source!=='calculated')return data;
 if(data.outstandingSaleCostsSource==='calculated'&&data.outstandingSaleCostsAmount===sync.amount)return data;
 const next={...data,outstandingSaleCostsAmount:sync.amount,outstandingSaleCostsSource:'calculated' as const};
 // Não fabricar composição financeira ausente nem fechar uma base divergente.
 if(!finiteNonnegative(data.totalPaidAmount)||!finiteNonnegative(data.calculatedRetentionAmount)||!finiteNonnegative(data.totalToReceive))return next;
 const previous=calculateDistratoTotals(data);
 if(cents(previous.totalPaidAmount)!==cents(data.totalPaidAmount)||cents(previous.calculatedRetentionAmount)!==cents(data.calculatedRetentionAmount)||
  (cents(previous.totalToReceive)!==cents(data.totalToReceive)&&cents(data.totalPaidAmount)-cents(data.calculatedRetentionAmount)!==cents(data.totalToReceive)))return data;
 const totals=calculateDistratoTotals(next);
 return {...next,totalToReceive:totals.totalToReceive,outstandingDebtAmount:totals.outstandingDebtAmount,balanceDueAmount:totals.balanceDueAmount};
}

/** Reconciliar valores derivados de registros completos, inclusive antes de salvar.
 * Só corrige snapshots cujo saldo anterior fecha e cuja retenção é reproduzível
 * pela regra antiga ou atual. Não fabrica composição, não altera CSV ou pagamentos. */
export function reconcileCalculatedDistrato(source:LinkedChargesSource&{distratoData?:Partial<DistratoScreenData>}):Partial<DistratoScreenData>|undefined{
 const d=source.distratoData;
 if(!d||(source.category!=='Distrato Unilateral'&&source.category!=='Distrato Bilateral'))return undefined;
 if(![d.paidPrincipalAmount,d.contractInterestAmount,d.monetaryCorrectionAmount,d.additionAmount,d.discountAmount,d.assignmentOfRightsAmount,d.retentionPercentage,d.totalPaidAmount,d.calculatedRetentionAmount,d.outstandingIptuAmount,d.outstandingSaleCostsAmount,d.totalToReceive].every(finiteNonnegative))return undefined;
 try{
  const totals=calculateDistratoTotals(d);
  const paid=cents(d.totalPaidAmount!),retained=cents(d.calculatedRetentionAmount!),iptu=cents(d.outstandingIptuAmount!),costs=cents(d.outstandingSaleCostsAmount!);
  if(paid!==cents(totals.totalPaidAmount))return undefined;
  const oldBase=paid-retained,oldNet=Math.max(0,oldBase-iptu-costs);
  if(hasExplicitZeroRetention(d,totals.calculatedRetentionAmount)&&retained===0)return {...d,...totals};
  if(cents(d.totalToReceive!)!==oldNet&&!(cents(d.totalToReceive!)===oldBase&&(d.outstandingDebtAmount===undefined||cents(d.outstandingDebtAmount)===iptu+costs)))return undefined;
  const fixed=fixedEntryAmount(d.retentionEntries),pct=totalRetentionPercent(d.retentionPercentage!,d.retentionEntries);
  const oldOriginalRetention=Math.round(distratoRetentionBase(d,totals.totalPaidAmount)*pct+1e-8)+cents(fixed)+cents(distratoFruition(d));
  if(retained!==cents(totals.calculatedRetentionAmount)&&!(d.retentionMode!=='fixed'&&resolveRetentionCalculationMode(d)==='subtotal'&&retained===oldOriginalRetention))return undefined;
  const tax=distratoIptuSync({category:source.category,adminCancellationData:source.adminCancellationData as ProcessTask['adminCancellationData']},d);
  const cost=distratoCostsSync(source,d);
  // Se ambos os encargos estão zerados e não há fonte fiscal/custos vinculada,
  // deixa o fluxo administrativo legado determinar outras receitas.
  if(iptu===0&&costs===0&&d.outstandingIptuSource!=='calculated'&&d.outstandingSaleCostsSource!=='calculated'&&!(tax.source==='calculated'&&tax.calculated!==undefined&&tax.amount>0)&&retained===cents(totals.calculatedRetentionAmount))return undefined;
  const next={...d,outstandingIptuAmount:tax.amount,outstandingSaleCostsAmount:cost.amount,...(tax.source?{outstandingIptuSource:tax.source}:{}),...(cost.source?{outstandingSaleCostsSource:cost.source}:{})};
  return {...next,...calculateDistratoTotals(next)};
 }catch{return undefined;}
}

export type CanonicalDistratoAllocation={
 base:number;
 iptu:number;
 costs:number;
 provisioned:number;
};

/** Distribuição única do distrato: 1ª IPTU, 2ª custas, 3ª saldo.
 * Aceita fechamento consistente ou o erro legado identificável: saldo salvo igual
 * à base antes dos débitos, com todos os insumos e totais conferidos.
 * Não calcula IPTU de períodos, não certifica dívida nem usa o CSV legado.
 */
export function canonicalDistratoAllocation(
 source:LinkedChargesSource&{distratoData?:Partial<DistratoScreenData>}
):CanonicalDistratoAllocation|undefined{
 if(source.category!=='Distrato Unilateral'&&source.category!=='Distrato Bilateral')return undefined;
 const original=source.distratoData;
 // A restituição integral tem precedência sobre IPTU, custas e alocações antigas.
 // Sem base conhecida, não inventar valor nem tratar retenção ausente como zero.
 if(original&&hasExplicitZeroRetention(original)){
  const amount=finiteNonnegative(original.totalPaidAmount)&&original.totalPaidAmount>0?original.totalPaidAmount:
   finiteNonnegative(original.totalToReceive)?original.totalToReceive:undefined;
  if(amount!==undefined){const base=cents(amount)/100;return {base,iptu:0,costs:0,provisioned:base};}
 }
 const d=reconcileCalculatedDistrato(source)??original;
 if(!d||![d.totalPaidAmount,d.calculatedRetentionAmount,
  d.outstandingIptuAmount,d.outstandingSaleCostsAmount,d.totalToReceive]
  .every(finiteNonnegative))return undefined;
 try{
  const totals=calculateDistratoTotals(d);
  const paid=cents(d.totalPaidAmount!);
  const retained=cents(d.calculatedRetentionAmount!);
  if(paid!==cents(totals.totalPaidAmount)||retained!==cents(totals.calculatedRetentionAmount))return undefined;
  const base=paid-retained;
  const iptu=cents(d.outstandingIptuAmount!);
  const costs=cents(d.outstandingSaleCostsAmount!);
  // Sem nenhum encargo discriminado na tela de origem, os lançamentos
  // posteriores do Cancelamento ADM continuam participando do cálculo.
  // A existência de um saldo fechado em zero encargos não pode apagar
  // custas cadastradas na área administrativa ou na Simulação.
  if(iptu===0&&costs===0){
   const admin=source.adminCancellationData;
   // Zero vinculado é válido após a remoção das custas, mas não pode ocultar
   // IPTU ou outros descontos administrativos ainda existentes.
   if(d.outstandingSaleCostsSource!=='calculated'||!admin||administrativeChargeSummary(admin).iptuAmount>0||administrativeCostItems({...admin,costRevenueItems:allowedCostItems(admin.costRevenueItems||[],source.category!),iptuRevenueItems:allowedCostItems(admin.iptuRevenueItems||[],source.category!)},source.category).length||additionalRevenueTotal(admin.additionalRevenues,true,admin.saleDate)>0||(admin.refundDeductions||[]).some(item=>!item.includedInCharges&&item.amount>0))return undefined;
  }
  const available=Math.max(0,base);
  const allocatedIptu=Math.min(available,iptu);
  const allocatedCosts=Math.min(available-allocatedIptu,costs);
  const final=available-allocatedIptu-allocatedCosts;
  // Não aceitar divergências arbitrárias nem fórmulas personalizadas que
  // não correspondam à distribuição em três destinos.
  if(cents(totals.outstandingDebtAmount)!==iptu+costs||cents(totals.totalToReceive)!==final)return undefined;
  const saved=cents(d.totalToReceive!);
  const hasInputs=[d.paidPrincipalAmount,d.contractInterestAmount,d.monetaryCorrectionAmount,
    d.additionAmount,d.discountAmount,d.assignmentOfRightsAmount,d.retentionPercentage].every(finiteNonnegative);
  if(saved!==final&&!(saved===base&&hasInputs&&
    (d.outstandingDebtAmount===undefined||cents(d.outstandingDebtAmount)===iptu+costs)))return undefined;
  return {base:available/100,iptu:allocatedIptu/100,costs:allocatedCosts/100,provisioned:final/100};
 }catch{return undefined;}
}

/** Valores planejados refletem sempre as parcelas do Distrato; datas e
 * números de processos de pagamento são preservados. Mudanças em quantias
 * não exigem confirmação manual: a programação depende da data e referência.
 */
export function alignPaymentsWithDistrato(
 allocations:PaymentAllocations|undefined,split:CanonicalDistratoAllocation
):PaymentAllocations{
 let aligned=allocations||{};
 for(const [key,amount] of [
  ['iptu',split.iptu],['costs',split.costs],['provisioned',split.provisioned]
 ] as const){
  const previous=aligned[key];
  aligned=updatePaymentAllocation(aligned,key,{
   paymentDate:previous?.paymentDate||'',
   paymentProcessNumber:previous?.paymentProcessNumber||'',
   amount,
  });
 }
 return aligned;
}

/** Salva a mudança de Distrato e seu planejamento financeiro NO MESMO
 * ProcessTask. Nunca sobrescreve linhas originais de custas, exercícios de
 * IPTU ou snapshot CSV. A base e o saldo ADM acompanham o distrato validado.
 */
export function synchronizeDistratoToAdministrative(
 task:ProcessTask,distratoData:DistratoScreenData
):ProcessTask{
 const reconciled=reconcileCalculatedDistrato({...task,distratoData});
 if(reconciled)distratoData={...distratoData,...reconciled};
 const sync=distratoIptuSync(task,distratoData);
 if((task.category==='Distrato Unilateral'||task.category==='Distrato Bilateral')&&sync.source==='calculated'){
  const data={...distratoData,outstandingIptuAmount:sync.amount,outstandingIptuSource:sync.source};
  const totals=calculateDistratoTotals(data);
  distratoData={...data,...totals};
 }
 distratoData=withLinkedDistratoCosts(task,distratoData);
 const updated={...task,distratoData};
 const split=canonicalDistratoAllocation(updated);
 if(!split)return updated;
 const admin={...task.adminCancellationData} as NonNullable<ProcessTask['adminCancellationData']>;
 // A origem importada é mantida em importedFinancials para auditoria;
 // refundBaseAmount é o valor corrente após retenção, ANTES dos débitos.
 admin.refundBaseAmount=split.base;
 admin.provisionedRefundAmount=split.provisioned;
 admin.retainedAmount=distratoData.calculatedRetentionAmount;
 if(distratoData.outstandingIptuSource==='calculated')admin.iptuPendingAmount=distratoData.outstandingIptuAmount??0;
 // Espelho anterior da Manutenção não pode sobrepor um Distrato alterado.
 if(admin.maintenanceFinancialAllocation)delete admin.maintenanceFinancialAllocation;
 const planned=alignPaymentsWithDistrato(resolvePaymentAllocations(task),split);
 return {...updated,distratoData:{...distratoData,totalToReceive:split.provisioned,outstandingDebtAmount:hasExplicitZeroRetention(distratoData)?0:(cents(distratoData.outstandingIptuAmount)+cents(distratoData.outstandingSaleCostsAmount))/100,balanceDueAmount:hasExplicitZeroRetention(distratoData)?0:Math.max(0,cents(distratoData.calculatedRetentionAmount)+cents(distratoData.outstandingIptuAmount)+cents(distratoData.outstandingSaleCostsAmount)-cents(distratoData.totalPaidAmount))/100},adminCancellationData:admin,paymentAllocations:planned};
}
