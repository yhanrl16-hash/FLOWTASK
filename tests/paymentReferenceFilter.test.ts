import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import type {ProcessTask} from '../src/types';
import {distinctPaymentReferences,paymentReferenceOccurrences,indexPaymentReferences,filterPaymentReferences,buildUauPaymentFilter} from '../src/utils/paymentReferenceFilter';
assert.deepEqual(distinctPaymentReferences('6447 E 6364; 6447, 0012'),['6447','6364','0012']);
assert.deepEqual(distinctPaymentReferences('123/2026 E 2026-45'),['123/2026','2026-45']);
assert.equal(paymentReferenceOccurrences('6447 E 6447')[0].count,2);
const task={id:'p1',processNumber:'PROC-1',paymentProcessNumber:'6447',paymentAllocations:{iptu:{paymentDate:'2026-12-09',paymentProcessNumber:'6364'}},paymentEntries:[{id:'a',sourceId:'refund:1',processNumber:'6447 E 6364',purpose:'Provisionado',status:'programado',plannedDate:'2026-12-09',amountCents:10000},{id:'b',sourceId:'iptu',processNumber:'6364',purpose:'IPTU',status:'cancelado',plannedDate:'2026-12-09',amountCents:200}]} as unknown as ProcessTask;
const rows=indexPaymentReferences([task]);
assert.equal(rows.length,3);
assert.equal(filterPaymentReferences(rows,'6447','exact').length,1);
assert.equal(filterPaymentReferences(rows,'6364','exact').length,1);
assert.equal(filterPaymentReferences(rows,'6364','exact',true).length,2);
assert.equal(filterPaymentReferences(rows,'64','partial').length,2);
assert.equal(filterPaymentReferences(rows,'64','exact').length,0);
assert.equal(filterPaymentReferences(rows,'','partial').length,0);
const src=readFileSync('src/components/MunicipalTitleFeeGenerator.tsx','utf8');
assert.ok(src.includes("group.id==='document'&&<PaymentReferenceFilter"));
assert.ok(src.includes("onChange={value=>change('numeroProcessoPagamento',value)}"));
console.log('Filtro de pagamento: referências múltiplas, repetição, correspondência exata/parcial e cancelados.');

assert.equal(buildUauPaymentFilter('6447 E 6364').expression,'( Dados_Proc.Num_Proc = 6364 ) OR ( Dados_Proc.Num_Proc = 6447 )');
assert.equal(buildUauPaymentFilter('6447; 06364, 6447').expression,'( Dados_Proc.Num_Proc = 6364 ) OR ( Dados_Proc.Num_Proc = 6447 )');
assert.equal(buildUauPaymentFilter('123').expression,'( Dados_Proc.Num_Proc = 123 )');
assert.equal(buildUauPaymentFilter('123/2026').expression,'');
assert.equal(buildUauPaymentFilter('6447 E texto').expression,'');
assert.equal(buildUauPaymentFilter('').expression,'');
assert.equal(buildUauPaymentFilter('0').expression,'');
const filterUi=readFileSync('src/components/PaymentReferenceFilter.tsx','utf8');
assert.ok(filterUi.includes('Copiar filtro avançado'));
assert.ok(filterUi.includes('value={generated.expression}'));

// Mesmo conjunto de processos para consultar a situação nos dois módulos.
assert.equal(buildUauPaymentFilter('6447 E 6364','NumProc_Pag').expression,'( NumProc_Pag = 6364 ) OR ( NumProc_Pag = 6447 )');
assert.equal(buildUauPaymentFilter('0012, 12, 12','NumProc_Pag').expression,'( NumProc_Pag = 12 )');
assert.equal(buildUauPaymentFilter('6447 OR texto','NumProc_Pag').expression,'');
assert.equal(buildUauPaymentFilter('0','NumProc_Pag').expression,'');
assert.equal(buildUauPaymentFilter('','NumProc_Pag').expression,'');
assert.ok(readFileSync('src/components/ProcessPaymentEntries.tsx','utf8').includes('<PaymentAdvancedQueries references='));
assert.ok(readFileSync('src/components/PaymentCenter.tsx','utf8').includes('<PaymentAdvancedQueries references='));

assert.deepEqual(buildUauPaymentFilter('16777, 16780 A 16784').numbers,['16777','16780','16781','16782','16783','16784']);
assert.deepEqual(distinctPaymentReferences('16780 a 16784'),['16780','16781','16782','16783','16784']);
assert.equal(buildUauPaymentFilter('9 A 2').expression,'');
assert.equal(buildUauPaymentFilter('1 A 1001').expression,'');
