import type {ProcessTask,InstallmentSimulation} from '../types';
import {calculateInstallmentsSchedule} from './processCalculations';
import {buildFinancialSummary} from './financialSummary';
import {canonicalDistratoAllocation} from './canonicalDistratoAllocation';
import {buildRefundInstallmentBreakdown} from './refundInstallmentsSchedule';
import {resolvePaymentAllocations} from './paymentAllocations';
import {validPaymentDay} from './paymentEntries';
export type PaymentSourceRow={id:string;parcel:string;purpose:string;amountCents:number;dueDate:string;processNumber:string};
const positive=(v:unknown):v is number=>typeof v==='number'&&Number.isFinite(v)&&v>0;
export function processPaymentSources(task:ProcessTask):PaymentSourceRow[]{
 const rows:PaymentSourceRow[]=[];
 const add=(id:string,parcel:string,purpose:string,amount:number,dueDate='',processNumber='')=>{
  if(positive(amount)&&Math.round(amount*100)>0)rows.push({id,parcel,purpose,amountCents:Math.round(amount*100),dueDate:validPaymentDay(dueDate)?dueDate:'',processNumber});
 };
 const a=task.agreementData;
 if(task.category==='Acordo Jurídico'&&a){
  const schedule=(saved:InstallmentSimulation[]|undefined,total:number|undefined,count:number|undefined,date:string|undefined,manual:boolean|undefined,beneficiary:'Requerente'|'Advogado')=>{
   if(saved?.length)return saved;
   if(manual||!positive(total)||!count||!Number.isInteger(count)||count<1||count>240||!date||!validPaymentDay(date))return [];
   return calculateInstallmentsSchedule(total,count,date,beneficiary).schedule;
  };
  for(const [prefix,label,items] of [
   ['applicant','Restituição do requerente',schedule(a.applicantInstallments,a.netAmountToReceive,a.installmentsCount,a.firstDueDate,a.manualApplicantSchedule,'Requerente')],
   ['lawyer','Honorários',schedule(a.lawyerInstallments,a.lawyerFeesAmount,a.lawyerInstallmentsCount,a.lawyerFirstDueDate,a.manualLawyerSchedule,'Advogado')]
  ] as const)for(const r of items)add(prefix+':'+r.number,String(r.number)+'/'+items.length,label,r.amount,r.dueDate);
  return rows;
 }
 if(!task.adminCancellationData&&!task.distratoData)return rows;
 const summary=buildFinancialSummary(task), allocations=resolvePaymentAllocations(task),admin=task.adminCancellationData;
 const canonical=canonicalDistratoAllocation(task);
 for(const [key,label] of [['iptu','IPTU'],['costs','Custas']] as const){
  const p=allocations[key];
  const calculated=summary.allocationRows[key==='iptu'?0:1]?.amount;
  // Os valores oficiais do Distrato não podem ser substituídos por um
  // valor antigo de agendamento. A data e a referência continuam preservadas.
  const amount=canonical?canonical[key]:p?.amount??calculated;
  if(positive(amount))add(key,key==='iptu'?'1':'2',label,amount,p?.paymentDate,p?.paymentProcessNumber);
 }
 const p=allocations.provisioned;
 const breakdown=buildRefundInstallmentBreakdown({provisioned:summary.provisioned,count:admin?.refundInstallmentsCount,amountPerInstallment:admin?.refundInstallmentAmount,firstDueDate:admin?.refundFirstDueDate,finalDueDate:admin?.refundFinalDueDate});
 if(breakdown.rows.length)for(const r of breakdown.rows)add('refund:'+r.number,String(r.number)+'/'+breakdown.rows.length,'Provisionado',r.amount,breakdown.rows.length===1?(p?.paymentDate||r.dueDate||''):(r.dueDate||''),breakdown.rows.length===1?p?.paymentProcessNumber:'');
 else if(breakdown.source==='ausente')add('refund:1','1','Provisionado',summary.provisioned,p?.paymentDate,p?.paymentProcessNumber);
 return rows;
}
