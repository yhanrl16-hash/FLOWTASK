import assert from 'node:assert/strict';
import React from 'react';
import {renderToStaticMarkup} from 'react-dom/server';
import {totalRetentionPercent,validateRetentionBreakdown} from '../src/utils/retentionBreakdown';
import {calculateDistratoTotals} from '../src/utils/processCalculations';
import {buildFinancialSummary} from '../src/utils/financialSummary';
import {AdditionalRetentionFields} from '../src/components/AdditionalRetentionFields';
import {RetentionPercentageInput} from '../src/components/RetentionPercentageInput';
import {DistratoScreenTab} from '../src/components/DistratoScreenTab';
import type {ProcessTask} from '../src/types';

const rows=[
 {id:'contractual',label:'Penalidade contratual',percentage:10.25},
 {id:'administrative',label:'Retenção administrativa',percentage:4.75}
];
assert.equal(totalRetentionPercent(20,rows),35);
assert.ok(Math.abs(totalRetentionPercent(25.506,[{id:'extra-3dp',label:'Adicional',percentage:1.234}])-26.74)<1e-9,'Tolerância apenas para representação binária do percentual; centavos permanecem exatos');
assert.equal(totalRetentionPercent(0,[{id:'fraction',label:'Fração',percentage:25.506}]),25.506);
assert.equal(validateRetentionBreakdown(10,[{id:'precision',label:'Adicional',percentage:1.23456789}]),undefined);
assert.ok(validateRetentionBreakdown(100,[{id:'above-limit',label:'Adicional',percentage:1e-12}]));
assert.equal(validateRetentionBreakdown(75,[{id:'limit',label:'Limite',percentage:25.001}])!==undefined,true);
assert.equal(validateRetentionBreakdown(20,rows),undefined);
const initial={paidPrincipalAmount:1000,retentionPercentage:20};
assert.equal(calculateDistratoTotals(initial).calculatedRetentionAmount,200,'Legacy retention unchanged');
const combined=calculateDistratoTotals({...initial,retentionEntries:rows});
assert.equal(combined.calculatedRetentionAmount,350,'Percentages add on original base, not sequentially');
assert.equal(combined.totalToReceive,650);
assert.equal(buildFinancialSummary({category:'Distrato Unilateral',distratoData:{...initial,...combined,retentionEntries:rows}}).retained,350);
const thousandths=calculateDistratoTotals({paidPrincipalAmount:10000,retentionPercentage:20,retentionEntries:[{id:'precise',label:'Retenção precisa',percentage:5.506}]});
assert.equal(thousandths.calculatedRetentionAmount,2550.6);
const cents=calculateDistratoTotals({paidPrincipalAmount:600.67,retentionPercentage:10.01,retentionEntries:[{id:'b',label:'Outra',percentage:5.02}]});
assert.equal(cents.calculatedRetentionAmount,90.28,'One rounding at the canonical total');
assert.ok(validateRetentionBreakdown(90,[{id:'over',label:'Excesso',percentage:10.01}]));
assert.ok(validateRetentionBreakdown(10,[{id:'duplicate',label:'A',percentage:10},{id:'duplicate',label:'B',percentage:10}]));
assert.ok(validateRetentionBreakdown(10,[{id:'invalid',label:'A',percentage:-1}]));
assert.equal(totalRetentionPercent(33.333,[]),33.333,'Historical precision must survive unchanged');
assert.equal(validateRetentionBreakdown(33.333,[]),undefined,'Legacy fractional rate is allowed');
assert.equal(totalRetentionPercent(33.333,[{id:'legacy-extra',label:'Extra',percentage:1.25}]),34.583);
const html=renderToStaticMarkup(<AdditionalRetentionFields primary={20} entries={rows} onEntries={()=>{}} totalPaid={1000}/>);
assert.match(html,/Adicionar percentual de retenção/);
assert.match(html,/Retenção total: 35,00%/);
assert.match(html,/<button[^>]*data-retention-tone="percentage"[^>]*>\+ Adicionar percentual de retenção/);
assert.match(html,/<button[^>]*data-retention-tone="deduction"[^>]*>\+ Adicionar desconto em reais/);
assert.match(html,/<span data-retention-tone="percentage"[^>]*>Retenção total: 35,00%<\/span>/);
assert.match(html,/<span data-retention-tone="deduction"[^>]*>R\$\s*350,00<\/span>/);
assert.match(html,/<span data-retention-tone="balance"[^>]*>Base após retenções \(antes de outros débitos\): R\$\s*650,00<\/span>/);
const negativeHtml=renderToStaticMarkup(<AdditionalRetentionFields primary={50} entries={[]} onEntries={()=>{}} totalPaid={2000} contractBase paidAmount={500} calculatedTotal={1000}/>);
assert.match(negativeHtml,/<span data-retention-tone="deduction"[^>]*>Saldo após retenção contratual \(antes da fruição e demais débitos\): -R\$\s*500,00<\/span>/);
const zeroHtml=renderToStaticMarkup(<AdditionalRetentionFields primary={100} entries={[]} onEntries={()=>{}} totalPaid={1000}/>);
assert.match(zeroHtml,/<span data-retention-tone="balance"[^>]*>Base após retenções \(antes de outros débitos\): R\$\s*0,00<\/span>/);
assert.match(html,/Porcentagem da retenção 2/);
const single=renderToStaticMarkup(<RetentionPercentageInput value={20} onChange={()=>{}}/>);
assert.match(single,/data-collab-field="distrato.retentionPercentage"/);
const detailTask={id:'retention-process',processNumber:'RET-2026-1',category:'Distrato Unilateral',
 distratoData:{...initial,...combined,retentionEntries:rows}
} as unknown as ProcessTask;
const detailHtml=renderToStaticMarkup(<DistratoScreenTab task={detailTask} canEdit={true} onUpdateDistrato={()=>{}}/>);
assert.match(detailHtml,/Adicionar percentual de retenção/,'Dedicated process screen must keep editing extra percentages');
assert.match(detailHtml,/ft-retention-slider/);
assert.match(detailHtml,/Retenção \(35%\)/,'Dedicated process screen shows combined rate, not the old primary rate');
console.log('Retenção múltipla: compatibilidade, percentuais distintos, centavos, limites e campos OK.');

const subtotalTask={...detailTask,distratoData:{...detailTask.distratoData!,retentionCalculationMode:'subtotal' as const}};
const subtotalHtml=renderToStaticMarkup(<DistratoScreenTab task={subtotalTask} canEdit onUpdateDistrato={()=>{}}/>);
assert.match(subtotalHtml,/aria-label="Base de aplicação dos percentuais"/);
assert.match(subtotalHtml,/value="subtotal" selected=""/);
assert.match(subtotalHtml,/subtotal após descontos fixos/);

const autoTask={...detailTask,distratoData:{...detailTask.distratoData!,retentionEntries:[{id:'fixed-first',label:'Desconto fixo',mode:'fixed' as const,percentage:0,fixedAmount:100}]}};
const autoHtml=renderToStaticMarkup(<DistratoScreenTab task={autoTask} canEdit onUpdateDistrato={()=>{}}/>);
assert.match(autoHtml,/value="auto" selected=""/);
assert.match(autoHtml,/Base em uso: subtotal após descontos fixos/);
