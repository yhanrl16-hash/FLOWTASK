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


export type ImportedCommentSelection={rows:ImportedCommentAmount[];amountCents:number;purpose:string;reference:string;date:string};
/** Centavos inteiros, cada identidade selecionada exatamente uma vez. Não inventa data única. */
export function summarizeImportedCommentSelection(items:readonly ImportedCommentAmount[],ids:readonly string[]):ImportedCommentSelection{
 const selected=new Set(ids);
 const rows=items.filter((item,index)=>selected.has(item.id)&&items.findIndex(row=>row.id===item.id)===index);
 const amountCents=rows.reduce((sum,row)=>sum+row.amountCents,0);
 if(!Number.isSafeInteger(amountCents)||amountCents<0)throw Error('Subtotal inválido.');
 const purposes=[...new Set(rows.map(row=>row.purpose))];
 const dates=[...new Set(rows.map(row=>row.date))];
 const references=[...new Set(rows.map(row=>row.reference).filter(Boolean))];
 return {rows,amountCents,purpose:purposes.join(' + '),reference:references.join(', '),date:dates.length===1?dates[0]:''};
}
/** Revalida o instantâneo utilizado no comentário sem criar uma parcela agregada. */
export function validateImportedCommentSelection(task:ProcessTask,snapshot:readonly ImportedCommentAmount[],amountCents:number){
 const current=summarizeImportedCommentSelection(importedCommentAmounts(task),snapshot.map(row=>row.id));
 const original=summarizeImportedCommentSelection(snapshot,snapshot.map(row=>row.id));
 if(snapshot.length!==original.rows.length||current.rows.length!==snapshot.length||current.amountCents!==amountCents||original.amountCents!==amountCents||
  snapshot.some(row=>{const live=current.rows.find(item=>item.id===row.id);return !live||live.amountCents!==row.amountCents||live.purpose!==row.purpose||live.date!==row.date||live.reference!==row.reference||live.parcel!==row.parcel;}))
  throw Error('As parcelas selecionadas ou o subtotal mudaram. Confira e selecione novamente antes de salvar.');
 return current;
}
