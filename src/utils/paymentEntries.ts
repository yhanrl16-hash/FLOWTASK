import type {ProcessPaymentEntry,ProcessTask} from '../types';
import {resolvePaymentAllocations} from './paymentAllocations';
import {validPaymentDay,validPaymentReference,paymentDateReached,paymentCalendarDay} from './paymentDataValidation';
export {validPaymentDay,validPaymentReference} from './paymentDataValidation';
export const hasRegisteredPaymentData=(entry:ProcessPaymentEntry)=>entry.status!=='cancelado'&&Number.isSafeInteger(entry.amountCents)&&entry.amountCents>0&&validPaymentReference(entry.processNumber)&&(validPaymentDay(entry.plannedDate)||(entry.status==='pago'&&validPaymentDay(entry.paidDate)));
/** Restituição provisionada não equivale a pagamento realizado. O vínculo de
 * origem também identifica parcelas provisionadas cuja descrição foi editada. */
export function isProvisionedPayment(entry:Pick<ProcessPaymentEntry,'purpose'|'sourceId'>):boolean{
 const purpose=(entry.purpose||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').trim().toLocaleLowerCase('pt-BR');
 return /^(?:provisionad[oa]s?|valor(?:es)? provisionad[oa]s?)(?:\s*[-–—:/]\s*.*)?$/.test(purpose)||/^refund:\d+$/.test(entry.sourceId||'');
}
type PaymentContextEntry=ProcessPaymentEntry & {task?:Pick<ProcessTask,'category'>};
/** A conferência manual excepcional é exclusiva do provisionado unilateral.
 * Sem contexto cadastral, preservar a proteção legada em vez de inferir modalidade. */
export function requiresManualProvisionedClearance(entry:PaymentContextEntry,category?:ProcessTask['category']):boolean{
 const processCategory=category??entry.task?.category;
 return isProvisionedPayment(entry)&&(processCategory===undefined||processCategory==='Distrato Unilateral');
}
/** Confirmação por data é derivada, reversível ao reagendar e não inventa recibo. */
export function isPaymentConfirmedByDate(entry:PaymentContextEntry,now:Date=new Date(),category?:ProcessTask['category']):boolean{
 return entry.status==='programado'&&!requiresManualProvisionedClearance(entry,category)&&hasRegisteredPaymentData(entry)&&paymentDateReached(entry.plannedDate,now);
}
/** Estado civil da parcela provisionada; não modifica o registro de pagamento. */
export function manualProvisionedStatus(entry:PaymentContextEntry,now:Date=new Date(),category?:ProcessTask['category']){
 if(entry.status==='pago'||entry.status==='cancelado'||!requiresManualProvisionedClearance(entry,category))return undefined;
 const today=paymentCalendarDay(now);
 if(!validPaymentDay(entry.plannedDate)||!validPaymentDay(today))return {label:'Provisionado — aguardando programação',tone:'neutral' as const};
 if(entry.plannedDate>today)return {label:'Provisionado — pagamento programado',tone:'scheduled' as const};
 if(entry.plannedDate===today)return {label:'Provisionado — aguardando baixa manual',tone:'due' as const};
 return {label:'Provisionado — baixa manual em atraso',tone:'overdue' as const};
}
export function operationalPaymentStatus(entry:PaymentContextEntry,now:Date=new Date(),category?:ProcessTask['category']):string{
 if(entry.status==='pago')return 'Pago';
 if(entry.status==='cancelado')return 'Cancelado';
 const provisioned=manualProvisionedStatus(entry,now,category);
 if(provisioned)return provisioned.label;
 if(isPaymentConfirmedByDate(entry,now,category))return 'Confirmado automaticamente por data';
 return !hasRegisteredPaymentData(entry)?'Dados pendentes':'Programado';
}
export function summarizeOperationalPaymentEntries(entries:readonly PaymentContextEntry[],now:Date=new Date(),category?:ProcessTask['category']){
 let confirmedByDateCents=0, awaitingCents=0;
 for(const entry of entries){
  if(entry.status==='cancelado'||entry.status==='pago'||!Number.isSafeInteger(entry.amountCents)||entry.amountCents<=0)continue;
  if(isPaymentConfirmedByDate(entry,now,category))confirmedByDateCents+=entry.amountCents;
  else awaitingCents+=entry.amountCents;
 }
 return {confirmedByDateCents,awaitingCents};
}
/** Data válida já programada: retirar somente alerta redundante da Central.
 * Não comprova liquidação nem substitui número/comprovante; prioridade de entrega permanece independente. */
export function hasScheduledPaymentDate(task:ProcessTask):boolean{
 const entries=task.paymentEntries||[];
 if(entries.some(e=>e.status!=='cancelado'&&(validPaymentDay(e.plannedDate)||e.status==='pago'&&validPaymentDay(e.paidDate))))return true;
 const allocations=resolvePaymentAllocations(task);
 if((['iptu','costs','provisioned'] as const).some(key=>{
  const linked=entries.some(e=>key==='provisioned'?/^refund:\d+$/.test(e.sourceId||''):e.sourceId===key);
  return !linked&&validPaymentDay(allocations[key]?.paymentDate||'');
 }))return true;
 if(task.category==='Acordo Jurídico'){
  const agreement=task.agreementData;
  const first=agreement?.applicantInstallments?.find(r=>r.number===1)||agreement?.applicantInstallments?.[0];
  return !entries.some(e=>e.sourceId==='applicant:1')&&validPaymentDay(agreement?.firstDueDate||first?.dueDate||'');
 }
 return !entries.some(e=>e.sourceId==='refund:1')&&validPaymentDay(task.adminCancellationData?.refundFirstDueDate||'');
}

/** A process qualifies only with both data points on the same saved payment.
 * A financial routing, stage, computed due date or hasPayment flag is not evidence.
 * Existing linked records take precedence over their legacy projected allocation. */
export function hasPaymentControlRecord(task:ProcessTask):boolean{
 const entries=task.paymentEntries||[];
 if(entries.some(hasRegisteredPaymentData))return true;
 const allocations=resolvePaymentAllocations(task);
 return (['iptu','costs','provisioned'] as const).some(key=>{
  const hasLink=entries.some(e=>key==='provisioned'?/^refund:\d+$/.test(e.sourceId||''):e.sourceId===key);
  const row=allocations[key];
  return !hasLink&&!!row&&validPaymentReference(row.paymentProcessNumber)&&validPaymentDay(row.paymentDate);
 });
}
/** The global summary excludes undated/incomplete payments; local editing retains them. */
export function paymentControlEntries<T extends ProcessPaymentEntry>(entries:T[]):T[]{
 return entries.filter(hasRegisteredPaymentData).map(e=>validPaymentDay(e.plannedDate)?e:{...e,plannedDate:e.paidDate});
}
export function validatePaymentEntry(entry:ProcessPaymentEntry,others:ProcessPaymentEntry[]):string|null {
 if(!entry.parcel.trim()||!entry.purpose.trim()||!entry.processNumber.trim())return 'Informe parcela, finalidade e número do processo.';
 if(!Number.isSafeInteger(entry.amountCents)||entry.amountCents<=0)return 'Informe um valor positivo válido.';
 // A linked payment can have its reference recorded before scheduling.
 if(!validPaymentDay(entry.plannedDate)&&!(entry.plannedDate===''&&Boolean(entry.sourceId?.trim())&&entry.status!=='pago'))return 'Informe uma data prevista válida.';
 if(entry.status==='pago'&&(!validPaymentDay(entry.paidDate)||!entry.proof.trim()))return 'Informe data efetiva e referência do comprovante.';
 if(entry.status!=='cancelado'&&others.some(r=>r.id!==entry.id&&r.status!=='cancelado'&&r.parcel.trim()===entry.parcel.trim()&&r.processNumber.trim().toLowerCase()===entry.processNumber.trim().toLowerCase()&&r.purpose.trim().toLowerCase()===entry.purpose.trim().toLowerCase()&&r.plannedDate===entry.plannedDate&&r.amountCents===entry.amountCents))return 'Já existe um registro com os mesmos dados.';
 return null;
}
export function summarizePaymentEntries<T extends ProcessPaymentEntry>(entries:T[]){
 const groups=new Map<string,{date:string;totalCents:number;paidCents:number;pendingCents:number;entries:T[]}>();
 for(const entry of entries){
  if(entry.status==='cancelado'||!Number.isSafeInteger(entry.amountCents)||entry.amountCents<=0)continue;
  const date=entry.plannedDate;
  const group=groups.get(date)||{date,totalCents:0,paidCents:0,pendingCents:0,entries:[]};
  group.entries.push(entry);group.totalCents+=entry.amountCents;
  if(entry.status==='pago')group.paidCents+=entry.amountCents;else group.pendingCents+=entry.amountCents;
  groups.set(date,group);
 }
 return [...groups.values()].sort((a,b)=>a.date.localeCompare(b.date));
}

/** Visual and operational totals share the same date-based classification.
 * The persisted paid status and proof of settlement are unchanged. */
export function paymentRowState(entry:PaymentContextEntry,now:Date=new Date(),category?:ProcessTask['category']):'cleared'|'pending'|'canceled'{
 if(entry.status==='cancelado')return 'canceled';
 return entry.status==='pago'||isPaymentConfirmedByDate(entry,now,category)?'cleared':'pending';
}
export function paymentSourceRowState(entries:readonly PaymentContextEntry[],remainingCents:number,now:Date=new Date(),category?:ProcessTask['category']):'cleared'|'pending'|'canceled'{
 const active=entries.filter(e=>e.status!=='cancelado');
 return remainingCents===0&&active.length>0&&active.every(e=>paymentRowState(e,now,category)==='cleared')?'cleared':'pending';
}
export function paymentDisplayTotals(entries:readonly PaymentContextEntry[],now:Date=new Date(),category?:ProcessTask['category']){
 const valid=entries.filter(e=>e.status!=='cancelado'&&Number.isSafeInteger(e.amountCents)&&e.amountCents>0);
 const settledCents=valid.filter(e=>e.status==='pago').reduce((sum,e)=>sum+e.amountCents,0);
 const {confirmedByDateCents,awaitingCents}=summarizeOperationalPaymentEntries(valid,now,category);
 return {paidCents:settledCents+confirmedByDateCents,settledCents,confirmedByDateCents,awaitingCents};
}

/** Cinco dias corridos de antecedência, no calendário civil da operação.
 * O aviso permanece ativo até pagamento, cancelamento ou reagendamento fora da janela. */
export function manualClearanceAlertDays(entry:PaymentContextEntry,now:Date=new Date(),category?:ProcessTask['category']):number|undefined{
 if((category??entry.task?.category)!=='Distrato Unilateral'||entry.status!=='programado'||!requiresManualProvisionedClearance(entry,category)||!Number.isSafeInteger(entry.amountCents)||entry.amountCents<=0||!validPaymentDay(entry.plannedDate))return undefined;
 const today=paymentCalendarDay(now);if(!validPaymentDay(today))return undefined;
 const days=(Date.parse(entry.plannedDate)-Date.parse(today))/86400000;
 return days<=5?days:undefined;
}
export function manualClearanceAlertText(days:number):string{
 return (days<0?'Data de pagamento ultrapassada há '+Math.abs(days)+' dia(s).':days===0?'Pagamento previsto para hoje.':'Pagamento previsto em '+days+' dia(s).')+' Confira a baixa ou prorrogue a despesa caso não seja paga.';
}
