import assert from 'node:assert/strict';
import React from 'react';
import {renderToStaticMarkup} from 'react-dom/server';
import {CSV_ASSOCIATIONS,inspectAdministrativeCsv,associatedCsvTask} from '../src/utils/administrativeCsv';
import {AdministrativeCancellationOverview} from '../src/components/AdministrativeCancellationOverview';
import {FinancialSummary} from '../src/components/FinancialSummary';
import {importedProvisionedValue,importedProvisionedText} from '../src/utils/importedFinancials';
import {getAdministrativeRefund} from '../src/utils/refundDeductions';
import type {Stage} from '../src/types';
Object.assign(globalThis,{localStorage:{getItem:()=>null,setItem:()=>{}}});
const headers=CSV_ASSOCIATIONS.map(([h])=>h),values:Record<string,string>={'CÓD. OBRA':'A5',CHAVE:'A5001',VENDA:'001','NOME DO CLIENTE':'CLIENTE TESTE','TIPO DO DISTRATO':'UNILATERAL COM PROVISÃO','VALOR A SER PROVISIONADO':'VALOR NEGATIVO'};
const text=[headers,headers.map(h=>values[h]||'')].map(r=>r.map(v=>'"'+v.replace(/"/g,'""')+'"').join(',')).join('\n');
const preview=inspectAdministrativeCsv(text),stage={id:'review',name:'Conferência'} as Stage;
const task=associatedCsvTask(preview.rows[0],headers,stage,{id:'admin',name:'Operador'},'sourceValues');
const overview=renderToStaticMarkup(<AdministrativeCancellationOverview task={task} userId="admin" onSave={()=>{}} onExport={()=>{}}/>);
assert.match(overview,/aria-label="Valor final a restituir"[^>]*>VALOR NEGATIVO<\/output>/,'Painel não apresenta R$ 0,00 para situação textual importada');
const paymentHtml=renderToStaticMarkup(<FinancialSummary source={task} onPaymentAllocationsChange={()=>{}}/>);
// Sem lançamentos ou agendamentos de IPTU/custas não devem surgir parcelas fictícias.
for(const id of ['iptu','costs']){
 assert.doesNotMatch(paymentHtml,new RegExp('data-collab-field="paymentAllocations\\.'+id+'\\.paymentDate"'));
}
for(const field of ['paymentDate','paymentProcessNumber']){
 assert.match(paymentHtml,new RegExp('data-collab-field="paymentAllocations\\.provisioned\\.'+field+'"'));
}
const original=getAdministrativeRefund(task).importedFinancials;
const withReferences={...task,paymentAllocations:{iptu:{paymentDate:'2026-10-25',paymentProcessNumber:'IPTU-001'},costs:{paymentDate:'2026-10-25',paymentProcessNumber:'CUST-001'},provisioned:{paymentDate:'2026-10-26',paymentProcessNumber:'FIN-001'}}};
const view=renderToStaticMarkup(<FinancialSummary source={withReferences}/>);
assert.match(view,/26\/10\/2026/);assert.match(view,/FIN-001/);
for(const id of ['iptu','costs'])assert.match(view,new RegExp('data-collab-field="paymentAllocations\\\\.'+id+'\\\\.paymentDate"'),'Referência já registrada continua acessível sem valor novo inventado');
assert.deepEqual(getAdministrativeRefund(withReferences).importedFinancials,original,'Informações de pagamento não recalculam o CSV');
console.log('Checkup: situação textual preservada no painel e campos/referências de pagamento disponíveis no resumo importado, sem recalcular valores OK.');

assert.equal(importedProvisionedValue(0,original),undefined,'Não grava zero como provisionado conhecido quando o CSV só informa situação');
assert.equal(importedProvisionedValue(0,{...original!,provisioned:0}),0,'Zero informado continua válido');
assert.equal(importedProvisionedValue(100,undefined),100,'Processos anteriores preservam o cálculo');
assert.equal(importedProvisionedText(0,{basis:''},String),'Não informado');
