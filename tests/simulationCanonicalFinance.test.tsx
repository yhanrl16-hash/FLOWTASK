import assert from 'node:assert/strict';
import React from 'react';
import {renderToStaticMarkup} from 'react-dom/server';
import type {ProcessTask} from '../src/types';
import {calculateDistratoTotals} from '../src/utils/processCalculations';
import {buildFinancialSummary} from '../src/utils/financialSummary';
import {financialCommentValues} from '../src/utils/financialCommentTemplates';
import {simulationValueSources,applySimulationSourceValue,addSimulationSourceItem} from '../src/utils/simulationValueSources';
import {ProcessSimulationFinancialEditor} from '../src/components/ProcessSimulationFinancialEditor';

const d={paidPrincipalAmount:1000,contractInterestAmount:0,monetaryCorrectionAmount:0,additionAmount:0,discountAmount:0,assignmentOfRightsAmount:0,retentionPercentage:50,outstandingIptuAmount:0,outstandingSaleCostsAmount:0};
const totals=calculateDistratoTotals(d);
const task={
 id:'p1',processNumber:'PROC-1',clientName:'CLIENTE',category:'Distrato Unilateral',
 distratoData:{...d,...totals},
 adminCancellationData:{
  refundBaseAmount:totals.totalToReceive,iptuPendingAmount:0,iptuCostsAmount:0,iptuBaseValue:0,
  cartorioCostsAmount:0,inspectionCost:0,wasteFeeProportionalAmount:0,iptuAdminRate:0,
  costRevenueItems:[{id:'c1',description:'Custas de cartório',amount:25,period:'2026',discountFromRefund:true}],
  iptuRevenueItems:[],additionalRevenues:[],refundDeductions:[]
 }
} as unknown as ProcessTask;

const before=buildFinancialSummary(task).provisioned;
assert.equal(before,475);
const sources=simulationValueSources(task);
assert.equal(sources.find(x=>x.id==='distrato.paidPrincipalAmount')?.amount,1000);
assert.equal(sources.find(x=>x.id==='cost:c1')?.amount,25);
assert.ok(sources.some(x=>x.id==='admin.refundBaseAmount'));
const updated=applySimulationSourceValue(task,'distrato.paidPrincipalAmount',1200);
assert.equal(updated.distratoData?.paidPrincipalAmount,1200);
assert.equal(updated.adminCancellationData?.refundBaseAmount,600,
 'Somente uma base ligada à restituição anterior deve acompanhar a mudança do distrato');
assert.equal(buildFinancialSummary(updated).provisioned,575);
// A Tela de Distrato fechada possui prioridade no comentário. Quando a
// conciliação de custas ainda não foi incorporada à tela, sinalizar a divergência
// sem substituir silenciosamente valores conferidos/manuais.
assert.equal(financialCommentValues(updated)['VALOR TOTAL'],'600,00',
 'Valor fechado da Tela de Distrato permanece até conferência dos lançamentos');
const updatedForSummary={...updated,distratoData:{...updated.distratoData!,totalToReceive:undefined}} as unknown as ProcessTask;
assert.equal(financialCommentValues(updatedForSummary)['VALOR TOTAL'],'575,00',
 'Sem tela fechada válida, o comentário usa o Resumo canônico');

const costs=applySimulationSourceValue(updatedForSummary,'cost:c1',45.56);
assert.equal(costs.adminCancellationData?.costRevenueItems?.[0].amount,45.56);
assert.equal(buildFinancialSummary(costs).provisioned,554.44);
assert.equal(financialCommentValues(costs)['VALOR TOTAL'],'554,44',
 'Custas editadas refletem no comentário quando a Tela de Distrato não possui valor fechado');

assert.equal(task.adminCancellationData?.costRevenueItems?.[0].amount,25,'Não mutar o objeto antigo');

const manual={...task,adminCancellationData:{...task.adminCancellationData!,refundBaseAmount:450}};
assert.equal(applySimulationSourceValue(manual,'distrato.paidPrincipalAmount',1100).adminCancellationData?.refundBaseAmount,450,
 'Respeitar uma base administrativa alterada manualmente');
const added=addSimulationSourceItem(task,{kind:'cost',description:'Taxa de cartório',period:'2026',amount:10});
assert.equal(added.adminCancellationData?.costRevenueItems?.length,2);
assert.equal(buildFinancialSummary(added).provisioned,before-10);
const addedOther=addSimulationSourceItem(task,{kind:'additional',description:'Contribuição',period:'2026',amount:15,discountFromRefund:false});
assert.equal(buildFinancialSummary(addedOther).provisioned,before,'Receitas não marcadas não descontam');
assert.throws(()=>applySimulationSourceValue(task,'cost:inexistente',7),/não existe/);
assert.throws(()=>applySimulationSourceValue(task,'distrato.retentionPercentage',101),/entre 0% e 100%/);
assert.throws(()=>applySimulationSourceValue(task,'cost:c1',-1),/Informe um valor/);
assert.throws(()=>addSimulationSourceItem(task,{kind:'cost',description:'',period:'',amount:10}),/descrição/);
const html=renderToStaticMarkup(<ProcessSimulationFinancialEditor task={task} canEdit={true}
 onSaveSourceValue={()=>true} onAddSourceItem={()=>true}/>);
assert.match(html,/Valores da Simulação/);
assert.match(html,/Valor principal pago/);
assert.match(html,/Custas de cartório/);
assert.match(html,/Adicionar IPTU, custa ou receita ao próprio processo/);
assert.match(html,/Restituição calculada/);
console.log('Simulação e origem: campos reais preenchidos, edição de lançamentos e criação na fonte, recálculo do Resumo e comentário, permissão, validações e não mutação OK.');
