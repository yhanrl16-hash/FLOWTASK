import assert from 'node:assert/strict';
import {renderToStaticMarkup} from 'react-dom/server';
import React from 'react';
import type {ProcessTask} from '../src/types';
import {buildRefundInstallmentBreakdown} from '../src/utils/refundInstallmentsSchedule';
import {FinancialSummary} from '../src/components/FinancialSummary';
import {buildFinancialSummary} from '../src/utils/financialSummary';
import {generateOfficialAdministrativeComment} from '../src/utils/officialProcessComment';

const ordinary=buildRefundInstallmentBreakdown({
 provisioned:846.10,count:4,firstDueDate:'2026-11-25',finalDueDate:'2027-02-25',
});
assert.deepEqual(ordinary.rows.map(r=>r.amount),[211.52,211.52,211.52,211.54],
 'Última prestação absorve centavos, fechando exatamente o saldo');
assert.equal(ordinary.rows.reduce((sum,r)=>sum+Math.round(r.amount*100),0),84610);
assert.deepEqual(ordinary.rows.map(r=>r.dueDate),['2026-11-25',undefined,undefined,'2027-02-25'],
 'Só exibir vencimentos efetivamente informados, sem gerar datas mensais');
assert.equal(buildRefundInstallmentBreakdown({provisioned:90,count:0}).rows.length,0);
assert.equal(buildRefundInstallmentBreakdown({provisioned:90}).rows.length,0,
 'Sem quantidade não criar parcelas fictícias');
assert.equal(buildRefundInstallmentBreakdown({provisioned:100,count:3,amountPerInstallment:60}).source,'inconsistente',
 'Quando as parcelas fixas ultrapassam a base é exigida conferência');
const fixed=buildRefundInstallmentBreakdown({provisioned:100,count:3,amountPerInstallment:30});
assert.deepEqual(fixed.rows.map(r=>r.amount),[30,30,40],
 'Valor de parcela informado prevalece; somente última parcela absorve saldo');
assert.equal(buildRefundInstallmentBreakdown({provisioned:0,count:3}).rows.length,3,
 'Saldo calculado zero é valor legítimo, não um número inventado');

const source={
 category:'Distrato Unilateral' as const,
 adminCancellationData:{
  refundBaseAmount:1000,cartorioCostsAmount:153.90,
  refundInstallmentsCount:4,
  refundFirstDueDate:'2026-11-25',
  refundFinalDueDate:'2027-02-25',
 },
};
const summary=buildFinancialSummary(source);
assert.equal(summary.provisioned,846.10);
const markup=renderToStaticMarkup(<FinancialSummary source={source} onPaymentAllocationsChange={()=>{}}/>);
assert.match(markup,/Valor previsto de 1ª parcela — IPTU em reais/,
 'A primeira parcela de IPTU deve aparecer mesmo quando o valor calculado é zero');
assert.match(markup,/Valor previsto de 2ª parcela — Custas em reais/,
 'A segunda parcela deve aparecer mesmo quando não houver lançamento de custas');
assert.match(markup,/Valor previsto de última parcela — Provisionado em reais/,
 'A última linha representa exclusivamente saldo depois de descontos');
assert.match(markup,/Todas as parcelas de restituição/,
 'Parcelamento explícito precisa exibir todas as prestações');
for(const amount of ['211,52','211,54','846,10'])assert.ok(markup.includes(amount),amount);
assert.equal((markup.match(/\dª parcela<\/td>/g)||[]).length,4,
 'Devem aparecer quatro parcelas de restituição com seus valores');
assert.match(markup,/Não informado/,'Nunca presumir vencimentos não cadastrados');
assert.deepEqual(source.adminCancellationData,{
 refundBaseAmount:1000,cartorioCostsAmount:153.90,refundInstallmentsCount:4,
 refundFirstDueDate:'2026-11-25',refundFinalDueDate:'2027-02-25',
},'Renderizar o quadro não modifica base nem parcela gravada');

const fromCsv=renderToStaticMarkup(<FinancialSummary source={{
 category:'Distrato Unilateral',
 adminCancellationData:{refundBaseAmount:1000,cartorioCostsAmount:153.90,refundInstallmentsCount:0},
 customFields:{'Nº DE PARCELAS':'3'},
}}/>);
assert.match(fromCsv,/Todas as parcelas de restituição/,
 'A quantidade real importada precisa aparecer mesmo se o campo administrativo ainda está vazio');
assert.match(fromCsv,/Quantidade de parcelas informada na planilha/,
 'Sinalizar a origem do número e necessidade de conferir a programação');
assert.equal((fromCsv.match(/\dª parcela<\/td>/g)||[]).length,3);
const noCount=renderToStaticMarkup(<FinancialSummary source={{
 category:'Distrato Unilateral',adminCancellationData:{refundBaseAmount:1000},
}}/>);
assert.doesNotMatch(noCount,/Todas as parcelas de restituição/,
 'Sem quantidade cadastrada não inventar cronograma');

// Divergência real: o comentário precisa apresentar SOMENTE o resultado
// base - custas, não o provisionado legado do distrato nem o aviso na mesma linha.
const task={
 id:'test-with-difference',category:'Distrato Unilateral',
 clientId:'TESTE',clientName:'TESTE',quadra:'1',lote:'2',loteamento:'TESTE',
 adminCancellationData:{
  refundBaseAmount:3041.53,inspectionCost:153.90,
  importedFinancials:{basis:'original-antiga',provisioned:1445.73},
  iptuPendingAmount:0,iptuBaseValue:0,iptuAdminRate:0,
 },
 distratoData:{
  totalPaidAmount:6083.06,
  calculatedRetentionAmount:3041.53,
  totalToReceive:1445.73,
  outstandingIptuAmount:1441.90,
  outstandingSaleCostsAmount:153.90,
 },
} as unknown as ProcessTask;
const computed=buildFinancialSummary(task);
assert.equal(computed.provisioned,2887.63,'Cálculo vigente permanece sem alteração');
const comment=generateOfficialAdministrativeComment(task);
assert.match(comment,/^PROVISIONADO: R\$ 2\.887,63$/m,
 'PROVISIONADO no comentário é exatamente o resultado após os abatimentos reais');
assert.doesNotMatch(comment,/PROVISIONADO:.*(?:DIVERGE|CONFERIR)/,
 'Avisos de auditoria não pertencem à linha de resultado financeiro');
assert.doesNotMatch(comment,/^PROVISIONADO: R\$ 1\.445,73$/m,
 'Não substituir resultado pelo valor antigo importado ou da Tela de Distrato');
import('node:fs').then(({readFileSync})=>{
 const component=readFileSync('src/components/CancelamentoAdminTab.tsx','utf8');
 assert.match(component,/refundBaseAmount,refundDeductions,refundFinalDueDate,refundInstallmentsCount,refundInstallmentAmount,refundFirstDueDate\}\};/,
  'Prévia deve reagir a quantidade, valor por parcela e primeiro vencimento editados antes de salvar');
});
console.log('Parcelas completas e provisionado do comentário: valores reais, centavos, desconto único e nenhum vencimento fictício OK.');
