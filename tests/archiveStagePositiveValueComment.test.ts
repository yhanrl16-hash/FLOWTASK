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
assert.match(archive,/^PROCESSO ENCAMINHADO PARA ARQUIVO/);
assert.match(archive,/PAGAMENTO DE IPTU E TAXAS PARA O DIA 18\/12\/2026 PROC'S DE PGTO PROC-TESTE-040/);
assert.match(archive,/PROCESSO DE DISTRATO UNILATERAL/);
assert.match(archive,/ID: 12345 - PESSOA FICTÍCIA - QD 04A - LT 01 - LOTEAMENTO CAMPO BELLO EXEMPLO - PORTO NACIONAL/);
assert.ok(stageTransitionSuggestion({name:'Arquivo Geral'},task).startsWith(archive));
assert.equal(stageTransitionSuggestion({name:'Aguardando Aprovação'},task).includes('PROCESSO DE DISTRATO UNILATERAL'),true);
const actor={id:'admin',name:'Operador',role:'Administrador'};
const comment=appendStageTransitionComment(task,'history-archive-1','Arquivo Geral',actor,'2026-11-23T13:00:00Z');
assert.ok(comment[0].content.startsWith(archive));
assert.equal(appendStageTransitionComment({...task,comments:comment},'history-archive-1','Arquivo Geral',actor,'2026-11-23T13:00:00Z').length,1,
 'Não duplicar comentário ao reprocessar mesma movimentação');
const edited=appendStageTransitionComment(task,'history-archive-2','Arquivo Geral',actor,
 '2026-11-23T13:00:00Z','COMENTÁRIO MANUAL REVISADO');
assert.equal(edited[0].content,'COMENTÁRIO MANUAL REVISADO','A edição manual prevalece');

const noValue={...task,distratoData:{...task.distratoData!,
 outstandingIptuAmount:0,outstandingSaleCostsAmount:calculated.totalPaidAmount-calculated.calculatedRetentionAmount,
 totalToReceive:0}} as ProcessTask;
assert.equal(archiveStageComment(noValue),'PROCESSO ENCAMINHADO PARA ARQUIVO',
 'Sem saldo positivo não inventar encaminhamento de valores');
const noPayments={...task,paymentAllocations:undefined} as ProcessTask;
const pending=archiveStageComment(noPayments);
assert.match(pending,/PAGAMENTO DE IPTU — DATA E PROCESSO DE PAGAMENTO PENDENTE/);
assert.doesNotMatch(pending,/XX\/XX\/XXXX|\bXXXX\b/,
 'Não simular datas ou referências ausentes');
const split={...task,paymentAllocations:{...task.paymentAllocations,
 costs:{amount:174.65,paymentDate:'2026-12-19',paymentProcessNumber:'PROC-TESTE-041'}}} as ProcessTask;
const splitText=archiveStageComment(split);
assert.match(splitText,/PAGAMENTO DE IPTU PARA O DIA 18\/12\/2026 PROC'S DE PGTO PROC-TESTE-040/);
assert.match(splitText,/PAGAMENTO DE TAXAS PARA O DIA 19\/12\/2026 PROC'S DE PGTO PROC-TESTE-041/);
assert.doesNotMatch(splitText,/PAGAMENTO DE IPTU E TAXAS PARA O DIA/);
const custom=stageTransitionSuggestion({name:'Arquivo Geral',commentSuggestionTemplate:'ATENÇÃO: {IDENTIFICACAO}'},task);
assert.match(custom,/ATENÇÃO: ID: 12345/,'Manter modelos de etapa configurados por administradores');
const template=renderStageCommentTemplate('{ENCAMINHAMENTO}\n{PAGAMENTO_IPTU_TAXAS}',{name:'Arquivo Geral'},task);
assert.match(template,/PAGAMENTO DE IPTU E TAXAS PARA O DIA/);
const noCity=archiveStageComment({...task,customFields:{}} as ProcessTask);
assert.doesNotMatch(noCity,/PORTO NACIONAL/,'Cidade ausente não é inferida');
const nonArchive=stageTransitionSuggestion({name:'Pagamento'},task);
assert.ok(nonArchive.startsWith('PROCESSO ENCAMINHADO PARA PAGAMENTO.'));
assert.match(nonArchive,/PAGAMENTOS REGISTRADOS/);
assert.deepEqual(task.comments,[],'A geração não modifica comentários persistidos');
const detailSource=readFileSync('src/components/ProcessDetailModal.tsx','utf8');
assert.ok(detailSource.includes("appendStageTransitionComment(task,'archive-'"),
 'A ação Arquivar no detalhe usa a mesma sugestão financeira e salva comentários');
const sharedSource=readFileSync('src/services/sharedProcesses.ts','utf8');
assert.ok(sharedSource.includes("remitted,'remittance-'")&&
 sharedSource.includes('appendStageTransitionComment('),
 'Remessa ao Arquivo persiste comentário dentro da transação');
console.log('Arquivo: valor positivo, IPTU/taxas, datas reais, identificação, edição manual, lote e idempotência OK.');
