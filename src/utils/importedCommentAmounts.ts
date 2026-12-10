import type {ProcessTask} from '../types';
import {processPaymentSources} from './processPaymentSources';
import {validPaymentDay,validPaymentReference} from './paymentDataValidation';

export type ImportedCommentAmount={id:string;purpose:string;parcel:string;amountCents:number;date:string;reference:string;origin:'registro'|'previsao'|'lancamento'};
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
 // Valores lançados são uma visão alternativa às parcelas, não uma nova dívida.
 const a=task.adminCancellationData;
 const add=(id:string,purpose:string,amount:number|undefined,period='')=>{
  const amountCents=Math.round((amount??0)*100);
  if(!purpose.trim()||!valid(amountCents))return;
  options.push({id:'lancamento:'+id,purpose,parcel:period||'Valor lançado',amountCents,date:'',reference:'',origin:'lancamento'});
 };
 if(a){
  for(const [prefix,items] of [['iptu',a.iptuRevenueItems||[]],['cost',a.costRevenueItems||[]],['other',a.additionalRevenues||[]]] as const){
   for(const item of items)add(prefix+':'+item.id,item.description||prefix,item.amount,item.period||String(item.year||''));
  }
  if(!a.iptuRevenueItems?.length)add('iptu-base',a.calculationDate?'IPTU — base anual informada':'IPTU informado',a.calculationDate?a.iptuBaseValue:a.iptuPendingAmount);
  add('iptu-cost','Custas de IPTU',a.iptuCostsAmount);
  add('cartorio','Custas de cartório',a.cartorioCostsAmount);
  add('lixo','Taxa de lixo',a.wasteFeeProportionalAmount);
  if(task.category!=='Distrato Bilateral')add('vistoria','Taxa de vistoria',a.inspectionCost);
 }
 // O desconto consolidado do Distrato só é exibido na ausência de detalhes ADM.
 if(!a&&task.distratoData){
  add('distrato-iptu','IPTU informado no distrato',task.distratoData.outstandingIptuAmount);
  add('distrato-cost','Custas informadas no distrato',task.distratoData.outstandingSaleCostsAmount);
 }
 return options;
}


export type ImportedCommentSelection={rows:ImportedCommentAmount[];amountCents:number;purpose:string;reference:string;date:string};
/** Centavos inteiros, cada identidade selecionada exatamente uma vez. Não inventa data única. */
export function summarizeImportedCommentSelection(items:readonly ImportedCommentAmount[],ids:readonly string[]):ImportedCommentSelection{
 const selected=new Set(ids);
 const rows=items.filter((item,index)=>selected.has(item.id)&&items.findIndex(row=>row.id===item.id)===index);
 if(rows.some(row=>row.origin==='lancamento')&&rows.some(row=>row.origin!=='lancamento'))throw Error('Selecione parcelas ou lançamentos, sem misturar as duas origens no subtotal.');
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
  snapshot.some(row=>{const live=current.rows.find(item=>item.id===row.id);return !live||live.amountCents!==row.amountCents||live.purpose!==row.purpose||live.date!==row.date||live.reference!==row.reference||live.parcel!==row.parcel||live.origin!==row.origin;}))
  throw Error('As parcelas selecionadas ou o subtotal mudaram. Confira e selecione novamente antes de salvar.');
 return current;
}
