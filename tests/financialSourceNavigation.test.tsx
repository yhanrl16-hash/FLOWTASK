import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import React from 'react';
import {renderToStaticMarkup} from 'react-dom/server';
import {FinancialSummary} from '../src/components/FinancialSummary';
import {paymentSourceTab,revenueSourceSection} from '../src/utils/financialSourceNavigation';

assert.equal(paymentSourceTab('Distrato Unilateral'),'distrato');
assert.equal(paymentSourceTab('Acordo Jurídico'),'acordo');
assert.equal(revenueSourceSection('iptu:base'),'iptu_calculos');
assert.equal(revenueSourceSection('iptu:cost'),'iptu_calculos');
assert.equal(revenueSourceSection('cost:base'),'custas');
assert.equal(revenueSourceSection('cost:vistoria'),'custas');
assert.equal(revenueSourceSection('inspection'),'vistoria_cartorio');
assert.equal(revenueSourceSection('other:taxa'),'receitas');
assert.equal(revenueSourceSection('waste'),'iptu_calculos');
assert.equal(revenueSourceSection('total'),'todos');

const source={
 category:'Distrato Unilateral' as const,
 distratoData:{paidPrincipalAmount:1000,retentionPercentage:10},
 adminCancellationData:{
  refundBaseAmount:900,iptuCostsAmount:45,cartorioCostsAmount:12,inspectionCost:10,
  costRevenueItems:[{id:'c1',description:'Taxa de vistoria',period:'2026',amount:20,discountFromRefund:true},{id:'c2',description:'Taxa de vistoria',period:'2026',amount:30,discountFromRefund:true}],
  additionalRevenues:[{id:'r1',description:'Serviço',period:'2026',amount:50,discountFromRefund:true}]
 }
};
const html=renderToStaticMarkup(<FinancialSummary source={source} onNavigateToSource={()=>{}}/>);
for(const label of [
 'Abrir origem de Total pago','Abrir origem de Retenção',
 'Abrir origem de Base do distrato antes dos abatimentos',
 'Abrir origem de Subtotal de Taxa de vistoria',
 'Abrir origem de Total de receitas e custas registradas',
 'Abrir origem de Total a descontar','Abrir origem de Provisionado final'
])assert.ok(html.includes(label),'Link para a origem do cálculo ausente: '+label);
assert.ok(!renderToStaticMarkup(<FinancialSummary source={source}/>).includes('Abrir origem de'),
 'Resumo sem contexto de abas não deve renderizar links inativos');
const modal=readFileSync('src/components/ProcessDetailModal.tsx','utf8');
const admin=modal.slice(modal.indexOf("{activeTab === 'admin' &&"),modal.indexOf("{activeTab === 'revisao' &&"));
const review=modal.slice(modal.indexOf("{activeTab === 'revisao' &&"),modal.indexOf("{activeTab === 'comentario-padrao' &&"));
assert.equal((admin.match(/<CancelamentoAdminTab/g)||[]).length,1,'Aba administrativa deve manter um único editor de valores');
assert.ok(review.includes('mode="review"'),'Aba Revisão deve acessar apenas a conferência do mesmo processo');
assert.ok(!review.includes('onNavigateToSource={tab=>setActiveTab(tab)}'),'A Revisão não cria novo editor de custos');
assert.ok(!admin.includes('AdministrativeCancellationOverview'),'Não criar segundo formulário de custos para o mesmo processo');
assert.ok(admin.includes('onNavigateToSource={tab=>setActiveTab(tab)}'),'Modal abre aba de origem');
const tab=readFileSync('src/components/CancelamentoAdminTab.tsx','utf8');
assert.ok(tab.includes('onNavigateToSource={openFinancialSource}'),'Subabas de cálculo ligadas ao resumo');
assert.ok(tab.includes('setAdminPanelTarget(old=>({id:target,seq:(old?.seq||0)+1}))'),'Navegar à janela onde o valor foi lançado');
console.log('Finanças: edição única de custas no Cancelamento ADM, totais clicáveis e origem por aba verificadas.');
