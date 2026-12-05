import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import type {ProcessTask,Stage} from '../src/types';
import {calculateDistratoTotals} from '../src/utils/processCalculations';
import {appendStageTransitionComment,isArchiveDestination,archiveStageComment,
 stageTransitionSuggestion,renderStageCommentTemplate} from '../src/utils/stageTransitionComment';

const input={
 paidPrincipalAmount:2500,contractInterestAmount:100,monetaryCorrectionAmount:0,
 additionAmount:0,discountAmount:0,assignmentOfRightsAmount:0,retentionPercentage:20,
 outstandingIptuAmount:125.35,outstandingSaleCostsAmount:174.65,
};
const calculated=calculateDistratoTotals(input);
const task={
 id:'test-archive-1',category:'Distrato Unilateral',
 clientId:'12345',clientName:'PESSOA FICTÍCIA',quadra:'04A',lote:'01',
 loteamento:'CAMPO BELLO EXEMPLO',enterprise:'EMPREEN TESTE',companySpe:'',
 customFields:{'Município':'Porto Nacional'},priority:'normal',documents:[],comments:[],
 distratoData:{...input,...calculated},
 paymentAllocations:{
  iptu:{amount:125.35,paymentDate:'2026-12-18',paymentProcessNumber:'PROC-TESTE-040'},
  costs:{amount:174.65,paymentDate:'2026-12-18',paymentProcessNumber:'PROC-TESTE-040'},
  provisioned:{amount:1780,paymentDate:'',paymentProcessNumber:''},
 }
} as unknown as ProcessTask;
assert.equal(isArchiveDestination('Arquivo'),true);
assert.equal(isArchiveDestination('Arquivo Geral'),true);
assert.equal(isArchiveDestination('Arquivo & Financeiro'),true);
assert.equal(isArchiveDestination('Encaminhado para Arquivo'),true);
assert.equal(isArchiveDestination('Aguardando Aprovação'),false);
const archive=archiveStageComment(task);
assert.match(archive,/^VALOR A RECEBER: R\$/);
assert.match(archive,/18\/12\/2026/);
assert.match(archive,/PROC'S DE PGTO PROC-TESTE-040 - EMPREEN TESTE/);
assert.ok(archive.endsWith('PROCESSO ENCAMINHADO PARA ARQUIVO E PAGAMENTO'));
assert.equal(stageTransitionSuggestion({name:'Arquivo Geral'},task),archive);
assert.ok(stageTransitionSuggestion({name:'Finalizado'},task).endsWith('PROCESSO FINALIZADO'));
assert.ok(stageTransitionSuggestion({name:'Encerramento',isFinal:true},task).endsWith('PROCESSO FINALIZADO'));
const actor={id:'admin',name:'Operador',role:'Administrador'};
const comment=appendStageTransitionComment(task,'history-archive-1','Arquivo Geral',actor,'2026-11-23T13:00:00Z');
assert.equal(comment[0].content,archive);
assert.equal(appendStageTransitionComment({...task,comments:comment},'history-archive-1','Arquivo Geral',actor,'2026-11-23T13:00:00Z').length,1);
const zero={...task,taskName:'ID: 12345 - PESSOA FICTÍCIA',adminCancellationData:{refundBaseAmount:0,iptuPendingAmount:0,hasIptuPayment:false},distratoData:undefined,paymentAllocations:undefined} as unknown as ProcessTask;
assert.equal(archiveStageComment(zero),'TITULAR SEM VALORES A RECEBER\nNÃO HÁ TRIBUTOS PENDENTES\nID: 12345 - PESSOA FICTÍCIA\n\nPROCESSO ENCAMINHADO PARA ARQUIVO');
assert.doesNotMatch(archiveStageComment({...zero,adminCancellationData:undefined}),/TITULAR SEM VALORES A RECEBER|NÃO HÁ TRIBUTOS PENDENTES/);
const split={...task,paymentAllocations:{...task.paymentAllocations,costs:{amount:174.65,paymentDate:'2026-12-19',paymentProcessNumber:'PROC-TESTE-041'}}} as ProcessTask;
assert.match(archiveStageComment(split),/19\/12\/2026/);
assert.match(archiveStageComment(split),/PROC-TESTE-041/);
assert.doesNotMatch(archiveStageComment({...task,paymentAllocations:undefined}),/XX\/XX\/XXXX|\bXXXX\b/);
assert.deepEqual(task.comments,[]);
const detailSource=readFileSync('src/components/ProcessDetailModal.tsx','utf8');
assert.ok(detailSource.includes("appendStageTransitionComment(task,'archive-'"));
const sharedSource=readFileSync('src/services/sharedProcesses.ts','utf8');
assert.ok(sharedSource.includes("remitted,'remittance-'")&&sharedSource.includes("buildFinalHandoffComment(remitted,destination==='Depto Financeiro'?'pagamento':'auto')"));
console.log('Comentário único de finalização, arquivo e pagamento: OK.');
