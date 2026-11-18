import assert from 'node:assert/strict';
import React from 'react';
import {renderToStaticMarkup} from 'react-dom/server';
import {readFileSync} from 'node:fs';
import type {FinancialSummarySource} from '../src/utils/financialSummary';
import {buildFinancialSummary} from '../src/utils/financialSummary';
import {FinancialSummary} from '../src/components/FinancialSummary';
import {importedFinancialBasis} from '../src/utils/importedFinancials';
import type {PaymentAllocations} from '../src/utils/paymentAllocations';

const source:FinancialSummarySource={
 category:'Distrato Unilateral',
 adminCancellationData:{
  refundBaseAmount:900,
  calculationDate:'2026-11-17',
  iptuAdminRate:10,
  iptuRevenueItems:[{
   id:'tax-2026',year:2026,period:'2026',description:'IPTU 2026',
   amount:476.69,calculationMode:'integral',useCalculationDate:false,
  }],
  cartorioCostsAmount:349.71,
 },
};
const first=buildFinancialSummary(source).allocationRows[0].amount;
assert.equal(first,524.36,'Valor real da primeira parcela é IPTU confirmado com taxa');

const html=renderToStaticMarkup(<FinancialSummary source={source}
 onPaymentAllocationsChange={()=>{}}/>);
assert.match(html,/aria-label="Valor previsto de 1ª parcela — IPTU em reais"[^>]*value="524\.36"/,
 'Campo de valor da primeira parcela deve mostrar valor calculado realmente registrado');
assert.match(html,/aria-label="Valor previsto de 2ª parcela — Custas em reais"[^>]*value="349\.71"/,
 'Segunda parcela usa somente custos registrados, sem duplicação da taxa de IPTU');
assert.match(html,/aria-label="Valor previsto de última parcela — Provisionado em reais"[^>]*value="25\.93"/,
 'Última parcela deve manter o valor real do resumo financeiro');
assert.deepEqual(source.adminCancellationData?.iptuRevenueItems?.[0].amount,476.69,
 'Exibir valores calculados não altera a origem do processo');
assert.equal(source.paymentAllocations,undefined,
 'Pré-visualizar parcela não cria um registro de agendamento fictício');

// Se o processo tem uma referência de parcela mas ainda não informou nenhum
// valor ou custo, a tela mostra "Não informado", nunca valor fictício.
const metadata:PaymentAllocations={iptu:{paymentDate:'2026-11-20',paymentProcessNumber:'PG-EXISTENTE'}};
const unknownHtml=renderToStaticMarkup(
 <FinancialSummary source={{category:'Distrato Unilateral',paymentAllocations:metadata}}
  onPaymentAllocationsChange={()=>{}}/>);
assert.match(unknownHtml,/aria-label="Valor previsto de 1ª parcela — IPTU em reais"[^>]*placeholder="Não informado"[^>]*value=""/,
 'Valor ausente precisa permanecer em branco com placeholder explícito');
assert.doesNotMatch(unknownHtml,/Valor previsto de 1ª parcela — IPTU em reais"[^>]*value="524\.36"/,
 'Nunca usar valor do processo de teste em outro processo');

// O valor manual do agendamento, se preenchido, tem precedência e não é
// sobrescrito pelo cálculo; o registro fica na origem até o usuário alterá-lo.
const overridden=renderToStaticMarkup(
 <FinancialSummary source={source}
  paymentAllocations={{iptu:{paymentDate:'2026-11-20',paymentProcessNumber:'PG-REAL',amount:450}}}
  onPaymentAllocationsChange={()=>{}}/>);
assert.match(overridden,/aria-label="Valor previsto de 1ª parcela — IPTU em reais"[^>]*value="450"/);
assert.doesNotMatch(overridden,/aria-label="Valor previsto de 1ª parcela — IPTU em reais"[^>]*value="524\.36"/);

// Dados financeiros importados sem informação da parcela NÃO podem herdar
// uma alocação calculada localmente se a origem importada não a confirmou.
const importedData={
 ...source.adminCancellationData,
};
const importedSource:FinancialSummarySource={
 ...source,
 adminCancellationData:{
  ...importedData,
  importedFinancials:{basis:importedFinancialBasis(importedData),distrato:900,provisioned:250},
 },
 paymentAllocations:metadata,
};
const importedHtml=renderToStaticMarkup(
 <FinancialSummary source={importedSource} onPaymentAllocationsChange={()=>{}}/>);
assert.match(importedHtml,/aria-label="Valor previsto de 1ª parcela — IPTU em reais"[^>]*placeholder="Não informado"[^>]*value=""/,
 'CSV sem valor da primeira parcela deve permanecer não informado');
const componentSource=readFileSync('src/components/FinancialSummary.tsx','utf8');
assert.match(componentSource,/\.\.\.details,amount:displayedAmount,\.\.\.change,scheduleConfirmed:false/,
 'Preencher data/referência deve persistir o mesmo valor real mostrado na primeira parcela');
assert.match(componentSource,/\.\.\.details,amount:displayedAmount,scheduleConfirmed:true/,
 'Confirmar agendamento registra o valor exibido, sem inventar valor de outra origem');
console.log('Parcela 1: cálculo real e visível; ausências/CSV não inventam valores; edição manual preservada.');
