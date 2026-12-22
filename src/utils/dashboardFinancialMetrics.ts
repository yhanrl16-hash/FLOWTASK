import type {ProcessTask} from '../types';
import {buildFinancialSummary} from './financialSummary';
import {validatePaymentEntry} from './paymentEntries';
import type {DashboardPeriodRange} from './dashboardPeriodRange';
import {financialDateScope} from './dashboardFinancialDateScope';

const valid=(v:unknown):v is number=>typeof v==='number'&&Number.isFinite(v)&&v>=0;
type Money={cents:number;samples:number};
const money=():Money=>({cents:0,samples:0});
const add=(m:Money,v:unknown)=>{if(valid(v)){m.cents+=Math.round(v*100);m.samples++;}};
export function dashboardFinancialTotals(tasks:ProcessTask[],range?:DashboardPeriodRange,now=new Date()){
 const agreements=money(),refunds=money(),withheld=money(),iptu=money(),costs=money(),lawyer=money(),planned=money(),paid=money();
 let unverified=0,invalidPayments=0,undatedFinancialItems=0;
 const addDated=(m:Money,v:unknown,date:string|undefined,allowFuture=false)=>{if(!valid(v))return;const status=financialDateScope(date,range,now,allowFuture);if(status==='include')add(m,v);else if(status==='undated')undatedFinancialItems++;};
 for(const task of tasks){
  const a=task.agreementData,d=task.distratoData,adm=task.adminCancellationData;
  // Valores atuais vinculados à data comprovada, não um saldo histórico reconstruído.
  const approvalDate=task.approvalEffectiveRegistration?.approvedAt;
  const calculationDate=adm?.calculationDate||task.processCalculationDate;
  let summary:ReturnType<typeof buildFinancialSummary>|undefined;
  if(adm||d){try{summary=buildFinancialSummary(task);}catch{unverified++;}}
  if(task.category==='Acordo Jurídico'){
   addDated(agreements,a?.agreementAmount,approvalDate);addDated(withheld,a?.iptuWithheldAmount,approvalDate);addDated(lawyer,a?.lawyerFeesAmount,approvalDate);
  }else if(task.category==='Distrato Unilateral'||task.category==='Distrato Bilateral'){
   if(valid(adm?.refundBaseAmount)||valid(d?.totalToReceive)||valid(adm?.provisionedAmount)){
    if(summary)addDated(refunds,summary.provisioned,calculationDate);else unverified++;
   }else unverified++;
  }
  if(adm&&summary){
   const s=summary;
   const iptuEvidence=Boolean(adm.iptuRevenueItems?.length||adm.legacyIptuConfirmed||(valid(adm.iptuBaseValue)&&adm.calculationDate));
   if(iptuEvidence&&!s.period.error)addDated(iptu,s.allocationRows.find(r=>r.number===1)?.amount,calculationDate);
   else if(valid(adm.iptuPendingAmount)&&adm.iptuPendingAmount>0)unverified++;
   if(adm.costRevenueItems?.length||valid(adm.cartorioCostsAmount)||valid(adm.iptuCostsAmount)||valid(adm.wasteFeeProportionalAmount)||valid(adm.inspectionCost))addDated(costs,s.allocationRows.find(r=>r.number===2)?.amount,calculationDate);
  }
  // Retenção judicial e IPTU administrativo são exibidos separadamente: não somar rubricas potencialmente sobrepostas.
  const entries=task.paymentEntries||[];
  const seen=new Set<string>();
  for(const entry of entries){
   if(entry.status==='cancelado')continue;
   if(seen.has(entry.id)){invalidPayments++;continue;}
   let error:string|null;
   try{error=validatePaymentEntry(entry,entries);}catch{error='Registro incompleto';}
   if(error){invalidPayments++;continue;}
   seen.add(entry.id);
   if(entry.status==='pago')addDated(paid,entry.amountCents/100,entry.paidDate);
   else addDated(planned,entry.amountCents/100,entry.plannedDate,true);
  }
 }
 return {agreements,refunds,withheld,iptu,costs,lawyer,planned,paid,unverified,invalidPayments,undatedFinancialItems};
}
