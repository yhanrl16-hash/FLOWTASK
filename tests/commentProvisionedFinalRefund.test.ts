import assert from 'node:assert/strict';
import type {ProcessTask} from '../src/types';
import {canonicalDistratoAllocation} from '../src/utils/canonicalDistratoAllocation';
import {confirmedDistratoCommentValues} from '../src/utils/distratoCommentValues';
import {buildFinancialSummary} from '../src/utils/financialSummary';
import {generateOfficialAdministrativeComment} from '../src/utils/officialProcessComment';

// Dados sintéticos: o saldo líquido do titular é a 3ª parcela, não a base
// anterior aos débitos. Nenhum campo financeiro é alterado pelo comentário.
const task={
 id:'test-refund-comment-only',category:'Distrato Unilateral',
 clientId:'TESTE',clientName:'TITULAR FICTÍCIO',quadra:'01',lote:'02',
 loteamento:'LOTEAMENTO EXEMPLO',
 distratoData:{
  paidPrincipalAmount:14000,contractInterestAmount:0,monetaryCorrectionAmount:0,
  additionAmount:0,discountAmount:0,assignmentOfRightsAmount:0,
  retentionPercentage:50,
  outstandingIptuAmount:2000,outstandingSaleCostsAmount:400,totalToReceive:4600,
  // Checkout legado: totais derivados não foram persistidos nesta versão.
 },
 adminCancellationData:{refundBaseAmount:7000,provisionedRefundAmount:7000},
 paymentAllocations:{
  iptu:{amount:2000,paymentDate:'',paymentProcessNumber:''},
  costs:{amount:400,paymentDate:'',paymentProcessNumber:''},
  provisioned:{amount:4600,paymentDate:'',paymentProcessNumber:''},
 },
} as unknown as ProcessTask;
const before=JSON.stringify(task);
assert.equal(canonicalDistratoAllocation(task),undefined,
 'Sem totais persistidos, a via canônica estrita não deve aprovar o distrato');
assert.equal(confirmedDistratoCommentValues(task)?.provisioned,4600,
 'O saldo líquido precisa fechar em centavos na Tela de Distrato');
assert.equal(buildFinancialSummary(task).provisioned,7000,
 'O resumo administrativo legado não deve ser regravado por este teste');

const comment=generateOfficialAdministrativeComment(task);
assert.match(comment,/^PROVISIONADO: R\$ 4\.600,00$/m,
 'O comentário usa o valor da terceira parcela sincronizada ao titular');
assert.match(comment,/^CLIENTE TEM VALOR A SER RESTITUIDO: SIM$/m);
assert.doesNotMatch(comment,/^PROVISIONADO: R\$ 7\.000,00$/m,
 'Não apresentar a base antes dos abatimentos como restituição');
assert.equal(JSON.stringify(task),before,'Gerar o comentário não pode alterar nenhuma aba');

const divergent={...task,paymentAllocations:{
 ...task.paymentAllocations,
 provisioned:{amount:4600.01,paymentDate:'',paymentProcessNumber:''},
}} as ProcessTask;
assert.match(generateOfficialAdministrativeComment(divergent),/^PROVISIONADO: R\$ 7\.000,00$/m,
 'Sem fechamento das três alocações, não substituir a fonte administrativa');

// Texto manual permanece intacto; não há mutação automática de histórico.
assert.equal(task.generatedProcessComment,undefined);
assert.deepEqual(task.comments,undefined);
console.log('Provisionado do comentário: terceira parcela sincronizada, sem alterar outras abas e sem aceitar distribuição divergente.');
