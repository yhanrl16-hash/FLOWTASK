import assert from 'node:assert/strict';
import React from 'react';
import {renderToStaticMarkup} from 'react-dom/server';
import {readFileSync} from 'node:fs';
import type {ProcessTask} from '../src/types';
import {administrativeChargeSummary} from '../src/utils/administrativeCharges';
import {getAdministrativeRefund} from '../src/utils/refundDeductions';
import {buildFinancialSummary} from '../src/utils/financialSummary';
import {generateOfficialAdministrativeComment} from '../src/utils/officialProcessComment';
import {RefundAllocation} from '../src/components/RefundAllocation';
import {FinancialSummary} from '../src/components/FinancialSummary';

const task={
 id:'test-phantom',category:'Distrato Unilateral',processNumber:'PROC-2026-0024',
 clientName:'TESTE',clientId:'68864',quadra:'17A',lote:'01',loteamento:'TESTE',
 adminCancellationData:{
  iptuPendingAmount:2091.85,iptuBaseValue:0,iptuAdminRate:10,
  calculationDate:'',iptuRevenueItems:[],iptuYearsDescription:'2023 A 2026',
  iptuAndWasteTotalAmount:2091.85,
  refundBaseAmount:3888.30,
  inspectionCost:0,cartorioCostsAmount:0,iptuCostsAmount:0,
  costRevenueItems:[],additionalRevenues:[],refundDeductions:[],wasteFeeProportionalAmount:0
 }
} as unknown as ProcessTask;
const admin=task.adminCancellationData!;
const fiscal=administrativeChargeSummary(admin);
assert.equal(fiscal.legacyIptuAmount,2091.85);
assert.equal(fiscal.unverifiedLegacyIptu,true);
assert.equal(fiscal.iptuAmount,0,'Sem lançamento, IPTU legado não pode virar desconto automático');
let financial=buildFinancialSummary(task);
assert.equal(financial.recordedTotal,0,'Não há receitas nem custas lançadas');
assert.deepEqual(financial.revenueGroups,[],'Não inventar receita por exercício');
assert.equal(financial.allocationRows[0].amount,0,'Sem primeira parcela fantasma');
assert.equal(financial.allocationRows[1].amount,0,'Sem segunda parcela fantasma');
assert.equal(getAdministrativeRefund(task).finalAmount,3888.30,'Não subtrair sem confirmação');
const official=generateOfficialAdministrativeComment(task);
assert.doesNotMatch(official,/IPTU E LIXO.*2\.091,85/,'Comentário oficial não pode ressuscitar agregado não comprovado');
assert.doesNotMatch(official,/TAXA DE IPTU REF\. 2023 A 2026/,'Exercícios escritos sem valores não criam débito');
const allocation=renderToStaticMarkup(<RefundAllocation source={task}/>);
assert.match(allocation,/IPTU antigo não discriminado/);
assert.match(allocation,/R\$(?:\s|&#xA0;|&nbsp;)*2\.091,85/);
assert.doesNotMatch(allocation,/IPTU com taxa administrativa<\/td>/,'Sem linha de cobrança de IPTU');
assert.doesNotMatch(allocation,/Soma das custas<\/td>/,'Sem linha de cobrança de custas');
const page=renderToStaticMarkup(<FinancialSummary source={task}/>);
assert.match(page,/IPTU histórico/);
assert.doesNotMatch(page,/1ª parcela — IPTU/,'Não exibir agendamento vazio de IPTU no resumo');
assert.doesNotMatch(page,/2ª parcela — Soma das custas/,'Não exibir agendamento vazio de custas no resumo');

const confirmed={...task,adminCancellationData:{...admin,legacyIptuConfirmed:true}};
assert.equal(administrativeChargeSummary(confirmed.adminCancellationData).iptuAmount,2091.85,'Somente confirmação explícita reconhece IPTU agregado');
assert.equal(getAdministrativeRefund(confirmed).allocationRows[0].amount,2091.85);
assert.equal(getAdministrativeRefund(confirmed).finalAmount,1796.45,'Confirmado: base menos IPTU, sem arredondamento incorreto');
assert.ok(renderToStaticMarkup(<RefundAllocation source={confirmed}/>).includes('IPTU com taxa administrativa'),'A linha legítima aparece após conferência');

const annual={...task,adminCancellationData:{...admin,iptuRevenueItems:[{id:'r1',year:2025,period:'2025',description:'IPTU',amount:100,useCalculationDate:false,calculationMode:'integral' as const}]}};
assert.equal(administrativeChargeSummary(annual.adminCancellationData).iptuAmount,110,'Lançamento por exercício com taxa administrativa de 10% prevalece sobre agregado legado');
assert.equal(administrativeChargeSummary(annual.adminCancellationData).unverifiedLegacyIptu,false);
assert.equal(getAdministrativeRefund(annual).allocationRows[0].amount,110);

const zero={...task,adminCancellationData:{...admin,iptuPendingAmount:0,iptuAndWasteTotalAmount:0,iptuYearsDescription:''}};
assert.equal(administrativeChargeSummary(zero.adminCancellationData).legacyIptuAmount,0);
assert.equal(getAdministrativeRefund(zero).allocationRows[0].amount,0);
const editor=readFileSync('src/components/CancelamentoAdminTab.tsx','utf8');
assert.match(editor,/legacyIptuConfirmed/,'Conferência salva junto do processo');
assert.match(editor,/Desconsiderar o valor legado e zerar ao salvar/);
assert.doesNotMatch(editor,/iptuPendingAmount:\s*2640|cartorioCostsAmount:\s*380\.50|inspectionCost:\s*450,/,
 'Novo processo não pode herdar dados de demonstração');
assert.match(editor,/officialFinance\.recordedTotal/,'Total geral deve vir do mesmo resumo');
console.log('IPTU fantasma: agregado preservado e não deduzido sem confirmação, custas zero, comentário alinhado, origem visível e inclusão legítima após conferência: OK.');
