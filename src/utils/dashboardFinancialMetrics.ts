import type {ProcessTask} from '../types';
import {buildFinancialSummary} from './financialSummary';
import {validatePaymentEntry} from './paymentEntries';

const valid=(v:unknown):v is number=>typeof v==='number'&&Number.isFinite(v)&&v>=0;
type Money={cents:number;samples:number};
const money=():Money=>({cents:0,samples:0});
const add=(m:Money,v:unknown)=>{if(valid(v)){m.cents+=Math.round(v*100);m.samples++;}};
type PaymentScope={tasks:ProcessTask[];include:(entry:NonNullable<ProcessTask['paymentEntries']>[number])=>boolean};
/** `payments` permite datar pagamentos pelo lançamento, independentemente da abertura do processo. */
export function dashboardFinancialTotals(tasks:ProcessTask[],payments?:PaymentScope){
 const agreements=money(),refunds=money(),withheld=money(),iptu=money(),costs=money(),lawyer=money(),planned=money(),paid=money();
 let unverified=0,invalidPayments=0;
 for(const task of tasks){
  const a=task.agreementData,d=task.distratoData,adm=task.adminCancellationData;
  let summary:ReturnType<typeof buildFinancialSummary>|undefined;
  if(adm||d){try{summary=buildFinancialSummary(task);}catch{unverified++;}}
  if(task.category==='Acordo Jurídico'){
   add(agreements,a?.agreementAmount);add(withheld,a?.iptuWithheldAmount);add(lawyer,a?.lawyerFeesAmount);
  }else if(task.category==='Distrato Unilateral'||task.category==='Distrato Bilateral'){
   if(valid(adm?.refundBaseAmount)||valid(d?.totalToReceive)||valid(adm?.provisionedAmount)){
    if(summary)add(refunds,summary.provisioned);else unverified++;
   }else unverified++;
  }
  if(adm&&summary){
   const s=summary;
   const iptuEvidence=Boolean(adm.iptuRevenueItems?.length||adm.legacyIptuConfirmed||(valid(adm.iptuBaseValue)&&adm.calculationDate));
   if(iptuEvidence&&!s.period.error)add(iptu,s.allocationRows.find(r=>r.number===1)?.amount);
   else if(valid(adm.iptuPendingAmount)&&adm.iptuPendingAmount>0)unverified++;
   if(adm.costRevenueItems?.length||valid(adm.cartorioCostsAmount)||valid(adm.iptuCostsAmount)||valid(adm.wasteFeeProportionalAmount)||valid(adm.inspectionCost))add(costs,s.allocationRows.find(r=>r.number===2)?.amount);
  }
  // Retenção judicial e IPTU administrativo são exibidos separadamente: não somar rubricas potencialmente sobrepostas.
 }
 for(const task of payments?.tasks??tasks){
  const entries=task.paymentEntries||[];
  const seen=new Set<string>();
  for(const entry of entries){
   if(entry.status==='cancelado')continue;
   if(seen.has(entry.id)){invalidPayments++;continue;}
   let error:string|null;
   try{error=validatePaymentEntry(entry,entries);}catch{error='Registro incompleto';}
   if(error){invalidPayments++;continue;}
   seen.add(entry.id);
   if(payments&&!payments.include(entry))continue;
   if(entry.status==='pago')add(paid,entry.amountCents/100);
   else add(planned,entry.amountCents/100);
  }
 }
 return {agreements,refunds,withheld,iptu,costs,lawyer,planned,paid,unverified,invalidPayments};
}
