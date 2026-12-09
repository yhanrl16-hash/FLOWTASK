import type {ProcessTask} from '../types';
import {processPaymentSources} from './processPaymentSources';
import {validPaymentDay,validPaymentReference} from './paymentDataValidation';

export type ImportedCommentAmount={id:string;purpose:string;parcel:string;amountCents:number;date:string;reference:string;origin:'registro'|'previsao'};
/** Seleção de obrigações existentes, não soma registros e previsões da mesma parcela.
 * Previsões parcialmente vinculadas não são oferecidas como novo pagamento integral.
 * Registros baixados/cancelados não voltam a ser sugeridos para pagar. */
export function importedCommentAmounts(task:ProcessTask):ImportedCommentAmount[]{
 const records=task.paymentEntries||[];
 const seen=new Set<string>();
 const valid=(n:number)=>Number.isSafeInteger(n)&&n>0;
 const options:ImportedCommentAmount[]=[];
 for(const row of records){
  if(seen.has(row.id))continue;seen.add(row.id);
  if(row.status==='cancelado'||row.status==='pago'||!valid(row.amountCents)||!row.purpose.trim())continue;
  options.push({id:'registro:'+row.id,purpose:row.purpose,parcel:row.parcel,amountCents:row.amountCents,date:validPaymentDay(row.plannedDate)?row.plannedDate:'',reference:validPaymentReference(row.processNumber)?row.processNumber:'',origin:'registro'});
 }
 for(const row of processPaymentSources(task)){
  if(records.some(entry=>entry.sourceId===row.id)||!valid(row.amountCents))continue;
  options.push({id:'previsao:'+row.id,purpose:row.purpose,parcel:row.parcel,amountCents:row.amountCents,date:row.dueDate,reference:validPaymentReference(row.processNumber)?row.processNumber:'',origin:'previsao'});
 }
 return options;
}
