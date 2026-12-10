import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import type {ProcessTask,ProcessPaymentEntry} from '../src/types';
import {importedCommentAmounts,summarizeImportedCommentSelection,validateImportedCommentSelection} from '../src/utils/importedCommentAmounts';
const payment=(overrides:Partial<ProcessPaymentEntry>={}):ProcessPaymentEntry=>({
 id:'iptu-pending',parcel:'1',purpose:'IPTU',amountCents:12345,plannedDate:'2026-12-15',processNumber:'10101',status:'programado',paidDate:'',proof:'',notes:'',updatedBy:'test',updatedAt:'2026-12-09T12:00:00Z',...overrides
});
const task={id:'test',category:'Acordo Jurídico',agreementData:{netAmountToReceive:400,installmentsCount:2,firstDueDate:'2026-12-15'},paymentEntries:[
 payment(),payment({id:'paid',status:'pago',paidDate:'2026-12-08',proof:'recibo'}),payment({id:'canceled',status:'cancelado'}),payment({id:'partial',sourceId:'applicant:1',purpose:'Restituição do requerente',amountCents:5000}),payment({id:'zero',amountCents:0})
]} as ProcessTask;
const before=JSON.stringify(task);
const options=importedCommentAmounts(task);
assert.deepEqual(options.map(x=>x.id),['registro:iptu-pending','registro:partial','previsao:applicant:2']);
assert.equal(options[0].amountCents,12345);
assert.equal(options[0].reference,'10101');
assert.equal(options[0].purpose,'IPTU');
assert.equal(options[2].amountCents,20000);
assert.equal(JSON.stringify(task),before);
assert.equal(importedCommentAmounts({...task,paymentEntries:[payment(),payment()]}).filter(x=>x.id==='registro:iptu-pending').length,1);
for(const file of ['CommentGeneratorView','StructuredFinancialCommentGenerator','MunicipalTitleFeeGenerator']){
 const source=readFileSync('src/components/'+file+'.tsx','utf8');
 assert.match(source,/<ImportedCommentAmounts/);
 assert.match(source,/<TemporaryCommentShelf/);
 assert.match(source,/temporary\.save\(entries,'registro'\)/);
}
const municipal=readFileSync('src/components/MunicipalTitleFeeGenerator.tsx','utf8');
assert.match(municipal,/descricaoTaxa:selection\.purpose,numeroProcessoPagamento:selection\.reference,dataPagamento:selection\.date/);
const shelf=readFileSync('src/components/TemporaryCommentShelf.tsx','utf8');
assert.match(shelf,/writeSessionDraft\(userId,key,field,next\)/);
assert.match(shelf,/readSessionDraft<Batch\[\]>\(userId,key,field,\[\]\)/);
assert.doesNotMatch(shelf,/onSaveAllGeneratedComments|onSaveMunicipalPaymentTexts/);
console.log('Seleção de valores e cópias temporárias: fontes únicas e separação do salvamento oficial.');

const selected=summarizeImportedCommentSelection(options,['registro:iptu-pending','previsao:applicant:2','registro:iptu-pending']);
assert.equal(selected.amountCents,32345);
assert.equal(selected.rows.length,2);
assert.equal(summarizeImportedCommentSelection(options,[]).amountCents,0);
assert.equal(selected.date,'');
assert.equal(validateImportedCommentSelection(task,selected.rows,32345).amountCents,32345);
assert.throws(()=>validateImportedCommentSelection(task,selected.rows,1),/mudaram/);
assert.throws(()=>validateImportedCommentSelection({...task,paymentEntries:[payment({status:'pago'})]},selected.rows,32345),/mudaram/);
const exact=[589455,589455,589455,589456].map((amountCents,index)=>({...options[0],id:String(index),amountCents}));
assert.equal(summarizeImportedCommentSelection(exact,['0','1','3']).amountCents,1768366);
assert.equal(summarizeImportedCommentSelection(exact,['0','1','2','3']).amountCents,2357821);

const importedSelector=readFileSync('src/components/ImportedCommentAmounts.tsx','utf8');
const importedCss=readFileSync('src/index.css','utf8');
assert.match(importedCss,/\.ft-payment-field-grid\s*>\s*:is\([^)]*\[data-payment-field=valor\][^)]*\)\{grid-column:1\/-1;/);
assert.match(importedSelector,/ft-imported-amounts-row/);
assert.match(importedSelector,/ft-imported-amounts-list/);
assert.doesNotMatch(importedSelector,/break-words/);
assert.match(importedCss,/\.ft-imported-amounts-row\{[^}]*white-space:nowrap/);
assert.match(importedCss,/\.ft-imported-amounts-list\{[^}]*overflow:auto/);

const withRevenues={...task,adminCancellationData:{
 iptuRevenueItems:[{id:'iptu-2025',description:'IPTU',period:'2025',year:2025,amount:150.25}],
 costRevenueItems:[{id:'cartorio-1',description:'Cartório',period:'2026',amount:40,discountFromRefund:true}],
 additionalRevenues:[{id:'taxa-1',description:'Taxa de lixo',period:'2026',amount:22.35,discountFromRefund:false}],
 iptuBaseValue:500,calculationDate:'2026-12-10'
}} as ProcessTask;
const revenues=importedCommentAmounts(withRevenues).filter(row=>row.origin==='lancamento');
assert.deepEqual(revenues.map(row=>row.id),['lancamento:iptu:iptu-2025','lancamento:cost:cartorio-1','lancamento:other:taxa-1']);
const revenueSelection=summarizeImportedCommentSelection(revenues,revenues.map(row=>row.id));
assert.equal(revenueSelection.amountCents,21260);
assert.equal(revenues[0].parcel,'2025');
assert.equal(validateImportedCommentSelection(withRevenues,revenueSelection.rows,21260).amountCents,21260);
assert.throws(()=>summarizeImportedCommentSelection([...options,...revenues],[options[0].id,revenues[0].id]),/sem misturar/);
