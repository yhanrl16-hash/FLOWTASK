import type {ProcessTask,ProcessPaymentEntry} from '../types';
import type {MunicipalFeeValues} from './municipalTransferFee';
import {parseBRL} from './commentInstallments';
import {validPaymentDay,validPaymentReference,validatePaymentEntry} from './paymentEntries';
import {validateImportedCommentSelection,type ImportedCommentAmount} from './importedCommentAmounts';
import {processPaymentSources} from './processPaymentSources';

export type MunicipalPaymentDraft=Pick<MunicipalFeeValues,'numeroProcessoPagamento'|'dataPagamento'|'valor'|'descricaoTaxa'|'fornecedor'|'numeroDocumento'|'ano'|'descricaoInsumo'>&{importedSelection?:ImportedCommentAmount[]};
const norm=(s:string)=>s.normalize('NFD').replace(/[\u0300-\u036f]/g,'').trim().replace(/\s+/g,' ').toUpperCase();
const references=(s:string)=>[...new Set(s.split(/\s*(?:[,;|\n]+|\s+E\s+|\s+OU\s+|\s+OR\s+|\s+\/\s+)\s*/i).map(norm).filter(Boolean))].sort().join('|');
/** One amount belongs to one payment record, even with multiple references.
 * The generator is not evidence of settlement. Never infer split amounts. */
export function planMunicipalPayment(task:ProcessTask,draft:MunicipalPaymentDraft,actor:string,at:string,id:string){
 const amount=parseBRL(draft.valor),amountCents=amount===null?NaN:Math.round(amount*100);
 if(draft.importedSelection&&(draft.importedSelection.length>1||draft.importedSelection.some(row=>row.origin==='lancamento'))){
  validateImportedCommentSelection(task,draft.importedSelection,amountCents);
  return {entries:task.paymentEntries||[],entryId:'',created:false,grouped:true as const};
 }
 const number=draft.numeroProcessoPagamento.trim(),date=draft.dataPagamento.trim(),purpose=draft.descricaoTaxa.trim();
 if(!validPaymentReference(number)||!validPaymentDay(date)||!purpose||!Number.isSafeInteger(amountCents)||amountCents<=0)throw Error('Preencha número do processo de pagamento, data válida, natureza e valor positivo para salvar os textos e o pagamento.');
 const entries=task.paymentEntries||[],active=entries.filter(e=>e.status!=='cancelado');
 const matches=active.filter(e=>references(e.processNumber)===references(number)&&e.plannedDate===date&&e.amountCents===amountCents&&norm(e.purpose)===norm(purpose));
 if(matches.length>1)throw Error('Há pagamentos repetidos com os mesmos dados. Confira o Controle de Pagamentos antes de salvar.');
 const notes=[['Fornecedor',draft.fornecedor],['Documento / NF',draft.numeroDocumento],['Período',draft.ano],['Insumo',draft.descricaoInsumo]].filter(([,v])=>v.trim()).map(([label,v])=>label+': '+v.trim()).join('\n');
 if(matches.length===1){
  const existing=matches[0];
  const lines=(existing.notes||'').split('\n');
  const missing=notes.split('\n').filter(line=>line&&!lines.includes(line));
  if(!missing.length)return {entries,entryId:existing.id,created:false};
  const updatedNotes=[existing.notes||'',...missing].filter(Boolean).join('\n');
  if(updatedNotes.length>4000)throw Error('Observações do pagamento excedem o limite. Confira o registro existente.');
  return {entries:entries.map(e=>e.id===existing.id?{...e,notes:updatedNotes,updatedAt:at,updatedBy:actor}:e),entryId:existing.id,created:false};
 }
 // Do not add a second amount if an existing reference overlaps and the other
 // financial facts agree except for purpose or composite reference.
 if(active.some(e=>e.plannedDate===date&&e.amountCents===amountCents&&references(e.processNumber).split('|').some(n=>n&&references(number).split('|').includes(n))))throw Error('Existe pagamento com referência, data e valor coincidentes. Confira o registro antes de cadastrar outro.');
 const sources=processPaymentSources(task);
 const candidates=sources.filter(s=>s.amountCents===amountCents&&norm(s.purpose)===norm(purpose)&&!entries.some(e=>e.sourceId===s.id)&&(!validPaymentReference(s.processNumber)||references(s.processNumber)===references(number))&&(!s.dueDate||s.dueDate===date));
 const source=candidates.length===1?candidates[0]:undefined;
 const entry:ProcessPaymentEntry={id, ...(source?{sourceId:source.id}:{}),parcel:source?.parcel||'Avulso',purpose,processNumber:number,plannedDate:date,amountCents,status:'programado',paidDate:'',proof:'',notes,updatedAt:at,updatedBy:actor};
 const issue=validatePaymentEntry(entry,entries);if(issue)throw Error(issue);
 return {entries:[...entries,entry],entryId:id,created:true};
}
