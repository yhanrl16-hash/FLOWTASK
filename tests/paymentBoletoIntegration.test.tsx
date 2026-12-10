import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import React from 'react';
import {renderToStaticMarkup} from 'react-dom/server';
import {MunicipalTitleFeeGenerator} from '../src/components/MunicipalTitleFeeGenerator';
import {defaultMunicipalFeeValues} from '../src/utils/municipalTransferFee';
import {buildPaymentBoletoName,boletoYearsFromPeriod,emptyPaymentBoletoFields,paymentBoletoAttempted,paymentBoletoValues,workCodeFromPaymentLoteamento} from '../src/utils/paymentBoletoName';
import type {ProcessTask} from '../src/types';

const task={id:'payment-boleto-test',clientName:'CLIENTE EXEMPLO',enterprise:'A5',quadra:'12',lote:'03'} as ProcessTask;
const payment={...defaultMunicipalFeeValues(task),descricaoTaxa:'IPTU E LIXO',ano:'2025 A 2026',dataPagamento:'2026-11-25'};
const base=emptyPaymentBoletoFields();
assert.deepEqual(base,{complemento:''},'Não repetir vencimento do boleto, que usa a data do pagamento.');
assert.equal(paymentBoletoAttempted(base),false,'Sem dados, o nome não deve ser tentado.');
assert.equal(paymentBoletoAttempted(base,payment),true,'Data do pagamento disponibiliza geração do boleto.');
assert.equal(paymentBoletoAttempted(base,{...payment,dataPagamento:''}),false);
assert.deepEqual(boletoYearsFromPeriod('2025 A 2026'),{start:'2025',end:'2026'});
assert.deepEqual(boletoYearsFromPeriod('2026'),{start:'2026',end:'2026'});
for(const period of ['2024 a 2026','2024–2026','2024 até 2026','Exercícios 2024 A 2026','ANO: 2024/2026']){
 assert.deepEqual(boletoYearsFromPeriod(period),{start:'2024',end:'2026'},period);
}
assert.deepEqual(boletoYearsFromPeriod('2024, 2026'),{start:'',end:''},'Não presumir intervalo de anos descontínuos.');
assert.equal(buildPaymentBoletoName({...payment,ano:'EXERCÍCIOS ANTERIORES'},{...base,periodoReceita:'2023 a 2025'},task),
 'BOLETO QD 12 LT 03 A5 RECEITA IPTU E LIXO 2023 A 2025 VENC 25-11-2026');
assert.throws(()=>buildPaymentBoletoName({...payment,ano:'EXERCÍCIOS ANTERIORES'},base,task),/Período da receita/);
assert.equal(buildPaymentBoletoName(payment,{...base,periodoReceita:'2020'},task),
 'BOLETO QD 12 LT 03 A5 RECEITA IPTU E LIXO 2025 A 2026 VENC 25-11-2026','Referência válida compartilhada tem prioridade.');

assert.deepEqual(boletoYearsFromPeriod('EXERCÍCIOS ANTERIORES'),{start:'',end:''},'Texto livre não pode inventar anos.');
assert.equal(paymentBoletoValues(payment,base,task).vencimento,'2026-11-25','Data de pagamento é o vencimento usado no nome.');
assert.equal(buildPaymentBoletoName(payment,base,task),
 'BOLETO QD 12 LT 03 A5 RECEITA IPTU E LIXO 2025 A 2026 VENC 25-11-2026');
assert.throws(()=>buildPaymentBoletoName({...payment,dataPagamento:''},base,task),/vencimento/);
const details={...base,complemento:'2ª via / parcela 03'};
const editedPayment={...payment,descricaoTaxa:'IPTU',ano:'2026',dataPagamento:'2026-12-10'};
assert.equal(buildPaymentBoletoName(editedPayment,details,task),
 'BOLETO QD 12 LT 03 A5 RECEITA IPTU 2026 VENC 10-12-2026 - 2A VIA PARCELA 03');
assert.equal(paymentBoletoValues(editedPayment,details,task).vencimento,'2026-12-10','Alterar o pagamento atualiza a renomeação.');
assert.throws(()=>buildPaymentBoletoName({...payment,dataPagamento:'2026-02-30'},base,task),/vencimento|Data de vencimento inválida/);
assert.throws(()=>buildPaymentBoletoName({...payment,ano:'2026 A 2024'},base,task),/anterior/);
assert.throws(()=>buildPaymentBoletoName(payment,{complemento:'x'.repeat(81)},task),/máximo 80/);
assert.equal(workCodeFromPaymentLoteamento('LAGUNA I (LAGUN)',task),'LAGUN');
assert.equal(buildPaymentBoletoName({...payment,loteamento:'LAGUNA I (LAGUN)'},base,task),
 'BOLETO QD 12 LT 03 LAGUN RECEITA IPTU E LIXO 2025 A 2026 VENC 25-11-2026');
assert.equal(paymentBoletoValues({...payment,descricaoTaxa:'LIXO',ano:'2026'},base,task).receitaTipo,'LIXO');
assert.equal(paymentBoletoValues({...payment,descricaoTaxa:'LIXO',ano:'2026'},base,task).receitaAnoInicial,'2026');

const html=renderToStaticMarkup(<MunicipalTitleFeeGenerator task={task} userId="unit-payment-boleto" onSaveAllGeneratedComments={()=>true}/>);
for(const label of ['Renomeação dos boletos — no mesmo pagamento','Data utilizada no nome do boleto','Complemento do nome do boleto','Copiar nome do boleto']){
 assert.ok(html.includes(label),'Elemento integrado na área de pagamento: '+label);
}
for(const duplicate of ['Vencimento do boleto no pagamento','Ano inicial do boleto no pagamento','Ano final do boleto no pagamento','Obra do boleto no pagamento','Tipo de receita do boleto no pagamento']){
 assert.ok(!html.includes(duplicate),'Não repetir campo já presente no formulário: '+duplicate);
}
const headerIndex=html.indexOf('Dados compartilhados para comentários');
const saveIndex=html.indexOf('Salvar todos os comentários');
const previewsIndex=html.indexOf('Comentário público');
const boletoIndex=html.indexOf('Renomeação dos boletos — no mesmo pagamento');
assert.ok(headerIndex>=0&&previewsIndex>headerIndex&&boletoIndex>previewsIndex&&saveIndex>boletoIndex,
 'O salvamento fica abaixo das prévias e renomeações.');
assert.match(html,/aria-label="Expandir Renomeação dos boletos — no mesmo pagamento"/);
assert.match(html,/aria-label="Expandir Comentário público"/);
assert.match(html,/ft-payment-desk/);
assert.match(html,/ft-payment-results-grid/);
assert.match(html,/ft-payment-pane-content/);
assert.doesNotMatch(html,/ft-payment-pane-scroll/);
assert.match(html,/ft-payment-parameter-groups/);
assert.doesNotMatch(html,/--ft-payment-result-rows/);
const paymentColumn=html.indexOf('data-parameter-column="payment"'),middleColumn=html.indexOf('data-parameter-column="property-document"'),complementsColumn=html.indexOf('data-parameter-column="complements"');
assert.ok(paymentColumn>=0&&paymentColumn<html.indexOf('data-parameter-group="payment"')&&html.indexOf('data-parameter-group="payment"')<middleColumn&&middleColumn<html.indexOf('data-parameter-group="property"')&&html.indexOf('data-parameter-group="property"')<html.indexOf('data-parameter-group="document"')&&html.indexOf('data-parameter-group="document"')<complementsColumn&&complementsColumn<html.indexOf('aria-label="Informações complementares"')&&html.indexOf('aria-label="Observação compartilhada para todos os comentários"')<html.indexOf('aria-label="Resultados gerados"'),'Pagamento à esquerda; imóvel acima da documentação na coluna central; complementos à direita.');
assert.match(html,/Texto completo; use Expandir para leitura em janela dedicada/);
assert.equal((html.match(/data-parameter-group=/g)||[]).length,3);
assert.equal((html.match(/ft-payment-result-card/g)||[]).length,6);
assert.match(html,/aria-label="Visualização completa do resultado"/);
assert.match(html,/aria-label="Configurações da parametrização"/);
assert.match(html,/de 6 modelos principais prontos/);
assert.match(html,/Observação compartilhada/i);
assert.match(html,/aria-label="Processo selecionado"/);
assert.match(html,/>Salvar todos os 4 textos no processo<\/button>/,'Sem boleto preenchido, preservar textos originais.');
assert.match(html,/disabled=""[^>]*>Copiar nome do boleto<\/button>/,'Sem pagamento, nome não pode ser copiado.');

for(const [label,kind] of [
 ['Comentário público','publico'],['Histórico contábil — A pagar (36)','aPagar'],
 ['Histórico contábil — Pago (24)','pago'],['Modelo de renomeação do arquivo','arquivo']
] as const){
 assert.ok(html.includes('Caixa de texto — '+label),'Caixa distinta para '+label);
 assert.ok(html.includes('data-preview-kind="'+kind+'"'),'Identidade visual para '+label);
}
assert.ok(!html.includes("Incluir modelo: IPTU/LIXO NÃO RECUPERÁVEL"),"O modelo adicional foi removido da parametrização.");
assert.ok(!html.includes('data-preview-kind="iptu"'),"O modelo removido não deve aparecer entre os resultados.");
assert.doesNotMatch(html,/Copiar modelo IPTU\/LIXO/);
assert.ok(html.includes('data-preview-kind="boleto"'),'Renomeação do boleto tem cor específica.');
assert.ok(html.includes('ft-payment-comment-preview'),'As prévias usam estilos semânticos, não somente utilitários.');
const css=readFileSync(new URL('../src/index.css',import.meta.url),'utf8');
assert.match(css,/\.ft-payment-desk\{display:grid;grid-template-columns:minmax\(0,1fr\)/);
assert.match(css,/\.ft-payment-parameter-groups\{display:grid;grid-template-columns:repeat\(auto-fit,minmax\(min\(100%,260px\),1fr\)\)/);
assert.match(css,/\.ft-payment-results-grid\{display:grid;grid-template-columns:repeat\(3,minmax\(0,1fr\)\)/);
assert.match(css,/\.ft-payment-results-grid\{[^}]*align-items:start/);
assert.match(css,/\.ft-comment-center \.ft-payment-results-grid\{align-items:start\}/);
assert.match(css,/@container payment-results \(max-width:840px\)\{[^}]*repeat\(2,minmax\(0,1fr\)\)/);
assert.match(css,/@container payment-results \(max-width:520px\)\{[^}]*grid-template-columns:minmax\(0,1fr\)/);
assert.deepEqual([...html.matchAll(/data-preview-kind="([^"]+)"/g)].map(m=>m[1]),['publico','aPagar','pago','arquivo','boleto','tributos'],'Seis resultados em ordem de leitura: três por linha em área ampla.');
assert.match(css,/\.ft-payment-pane-content\{[^}]*max-height:none;overflow:visible/);
assert.match(css,/\.ft-payment-results-grid\{[^}]*grid-auto-rows:auto/);
assert.doesNotMatch(css,/\.ft-payment-results-grid\{[^}]*contain:size/);
assert.match(css,/\.ft-payment-result-card \.ft-payment-result-preview\{[^}]*max-height:none;overflow:visible/);
assert.match(css,/\.ft-comment-model-grid\{[^}]*max-height:none;overflow:visible/);
assert.doesNotMatch(css,/\.ft-payment-pane-scroll\{/);
const generator=readFileSync(new URL('../src/components/CommentGeneratorView.tsx',import.meta.url),'utf8');
assert.match(generator,/ft-comment-horizontal-library/);
assert.match(generator,/ft-comment-model-grid/);
assert.match(generator,/setLibraryOpen\(false\)/);
assert.doesNotMatch(generator,/<aside className="ft-comment-library/);
for(const kind of ['publico','aPagar','pago','arquivo','iptu','boleto']){
 assert.ok(css.includes('[data-preview-kind="'+kind+'"]'),'Há uma paleta CSS para '+kind);
}
for(const prop of [
 'background:var(--ft-payment-card) !important;',
 'background:var(--ft-payment-preview) !important;',
 'border:2px solid var(--ft-payment-border) !important;'
]){
 assert.ok(css.includes(prop),'O tema Glassy não deve sobrescrever as cores: '+prop);
}
assert.equal((html.match(/aria-label="Caixa de texto — /g)||[]).length,4,'Quatro caixas coloridas de comentários.');
console.log('Gerador de Comentários: 4 prévias com cores distintas, boleto colorido e data de pagamento sem duplicação OK.');

assert.match(css,/\.ft-payment-parameter-groups\{[^}]*align-items:start/);
assert.match(css,/\.ft-payment-parameter-column\{[^}]*align-self:start/);
assert.match(css,/\.ft-payment-parameter-column > section\{[^}]*flex:0 0 auto/);
assert.match(css,/\.ft-payment-parameter-column \.ft-payment-complement-fields\{[^}]*justify-content:flex-start/);
assert.match(html,/ft-payment-complement-fields/);

assert.match(html,/ft-payment-wide-amounts/,'Seletor financeiro ocupa uma área própria');
assert.match(css,/\.ft-payment-wide-amounts \.ft-imported-amounts-groups\{display:grid/);
assert.match(css,/\.ft-payment-parameter-column > section > \.ft-payment-field-grid\{[^}]*align-content:start/);
