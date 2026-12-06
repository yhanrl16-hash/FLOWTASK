import type {ProcessTask,Stage,ProcessPaymentEntry} from '../types';
import {hasActualArchiveRecord,activeProcessRemittance} from './myPendingTasks';
import {isTaskCanceled} from './sla';
import {validPaymentDay,validPaymentReference,paymentCalendarDay} from './paymentDataValidation';
import {validRecordedDelivery} from './processRemittance';
import {processPaymentSources} from './processPaymentSources';
export type PaymentCenterRow={id:string;task:ProcessTask;parcel:string;purpose:string;amountCents:number;date:string;reference:string;status:'a-programar'|'programado'|'encaminhado'|'vencendo'|'data-atingida'|'liquidado'|'conferir'|'historico';kind:'registro'|'previsao';paidDate:string;proof:string;issues:string[];closed:boolean;record?:ProcessPaymentEntry};
export function paymentCenterRows(tasks:readonly ProcessTask[],stages:Stage[],now:Date):PaymentCenterRow[]{
 const today=paymentCalendarDay(now),result:PaymentCenterRow[]=[];
 const stageMap=new Map(stages.map(s=>[s.id,s]));
 for(const task of tasks){
  const canceled=isTaskCanceled(task.currentStageId,stages)||/^(?:processo )?cancelad[oa]s?$/i.test(stageMap.get(task.currentStageId)?.name.trim()||'');
  const closed=canceled||hasActualArchiveRecord(task);
  const records=(task.paymentEntries||[]).filter((e,i,a)=>a.findIndex(x=>x.id===e.id)===i);
  const remittance=activeProcessRemittance(task);
  const forwarded=Boolean(remittance&&['Depto Financeiro','Arquivo & Financeiro'].includes(remittance.destination)&&validRecordedDelivery(remittance));
  for(const e of records){
   const issues:string[]=[];
   const validAmount=Number.isSafeInteger(e.amountCents)&&e.amountCents>0;
   const registered=validAmount&&validPaymentReference(e.processNumber)&&validPaymentDay(e.plannedDate);
   const settled=e.status==='pago'&&validAmount&&validPaymentDay(e.paidDate)&&!!e.proof?.trim();
   if(!validAmount)issues.push('Valor inválido');
   if(e.status!=='cancelado'&&!validPaymentReference(e.processNumber))issues.push('Número do pagamento ausente');
   if(e.status==='pago'&&!settled)issues.push('Baixa sem data efetiva ou comprovante válido');
   if(e.status==='pago'&&validPaymentDay(e.paidDate)&&e.paidDate>today)issues.push('Data efetiva futura');
   if(e.status==='pago'&&validPaymentDay(e.plannedDate)&&validPaymentDay(e.paidDate)&&e.paidDate>e.plannedDate)issues.push('Pagamento após a data prevista');
   const days=validPaymentDay(e.plannedDate)?(Date.parse(e.plannedDate)-Date.parse(today))/86400000:Infinity;
   const duplicate=records.some(r=>r.id!==e.id&&r.status!=='cancelado'&&r.parcel===e.parcel&&r.purpose===e.purpose&&r.processNumber===e.processNumber&&r.plannedDate===e.plannedDate&&r.amountCents===e.amountCents);
   if(duplicate&&e.status!=='cancelado')issues.push('Possível duplicidade — conferir');
   const historical=closed||e.status==='cancelado';
   const status=historical?'historico':e.status==='pago'?(settled&&e.paidDate<=today?'liquidado':'conferir'):!registered?'a-programar':days<=0?'data-atingida':days<=3?'vencendo':forwarded?'encaminhado':'programado';
   result.push({id:task.id+':'+e.id,task,parcel:e.parcel,purpose:e.purpose,amountCents:validAmount?e.amountCents:0,date:validPaymentDay(e.plannedDate)?e.plannedDate:'',reference:e.processNumber,status,kind:'registro',paidDate:e.paidDate,proof:e.proof,issues,closed:historical,record:e});
  }
  if(closed)continue;
  try{
   for(const source of processPaymentSources(task)){
    const linked=records.filter(e=>e.sourceId===source.id);
    // Cancelamento não ressuscita uma previsão; vínculos parciais não duplicam o valor já cadastrado.
    if(linked.length&&linked.every(e=>e.status==='cancelado'))continue;
    const covered=linked.filter(e=>e.status!=='cancelado'&&Number.isSafeInteger(e.amountCents)&&e.amountCents>0).reduce((n,e)=>n+e.amountCents,0);
    const remaining=Math.max(0,source.amountCents-covered);
    if(!remaining)continue;
    result.push({id:task.id+':source:'+source.id,task,parcel:source.parcel,purpose:source.purpose,amountCents:remaining,date:source.dueDate,reference:source.processNumber,status:'a-programar',kind:'previsao',paidDate:'',proof:'',issues:[],closed:false});
   }
  }catch{/* financial source calculation remains in the original process view */}
 }
 return result;
}
export function paymentCenterTotals(rows:readonly PaymentCenterRow[]){
 const active=rows.filter(r=>!r.closed),registered=active.filter(r=>r.kind==='registro');
 const sum=(items:readonly PaymentCenterRow[])=>items.reduce((n,r)=>n+r.amountCents,0);
 return {active,registered,forecastCents:sum(active.filter(r=>r.kind==='previsao')),registeredCents:sum(registered),settledCents:sum(registered.filter(r=>r.status==='liquidado')),pendingCents:sum(registered.filter(r=>r.status!=='liquidado')),reachedCents:sum(registered.filter(r=>r.status==='data-atingida'))};
}
