import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import type {ProcessTask,ProcessPaymentEntry} from '../src/types';
import {importedCommentAmounts} from '../src/utils/importedCommentAmounts';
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
assert.match(municipal,/descricaoTaxa:row\.purpose,numeroProcessoPagamento:row\.reference,dataPagamento:row\.date/);
const shelf=readFileSync('src/components/TemporaryCommentShelf.tsx','utf8');
assert.match(shelf,/writeSessionDraft\(userId,key,field,next\)/);
assert.match(shelf,/readSessionDraft<Batch\[\]>\(userId,key,field,\[\]\)/);
assert.doesNotMatch(shelf,/onSaveAllGeneratedComments|onSaveMunicipalPaymentTexts/);
console.log('Seleção de valores e cópias temporárias: fontes únicas e separação do salvamento oficial.');
