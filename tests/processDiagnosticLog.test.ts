import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {buildProcessDiagnosticLog} from '../src/utils/processDiagnosticLog';
import type {ProcessTask} from '../src/types';

const task={
 id:'test-process',processNumber:'PROC-2026-0040',taskName:'Nome digitado manualmente',
 clientId:'224745',clientName:'CLIENTE TESTE',clientDoc:'11122233344',
 enterprise:'A5',companySpe:'SPE EXEMPLO',loteamento:'LOTEAMENTO A5',quadra:'03',lote:'07',
 category:'Distrato Unilateral',currentStageId:'waiting',customFields:{Venda:'2204',Observação:''},
 distratoData:{paidPrincipalAmount:1000,totalPaidAmount:1000,retentionPercentage:10,calculatedRetentionAmount:100,totalToReceive:900},
 adminCancellationData:{refundBaseAmount:900,cartorioCostsAmount:50,iptuPendingAmount:100,legacyIptuConfirmed:false,additionalRevenues:[{description:'Receita avulsa',amount:0,discountFromRefund:false}]},
 comments:[{id:'comment-1',content:'Comentário manual de conferência'}],documents:[],pendings:[],history:[],timers:[],auditLogs:[],approvals:[],
 paymentAllocations:{costs:{paymentDate:'2026-12-01',paymentProcessNumber:'PROC-PGTO-2',amount:50}}
} as unknown as ProcessTask;
const baseline=structuredClone(task);
const result=buildProcessDiagnosticLog(task,[],new Date('2026-11-14T10:00:00.000Z'));
assert.match(result,/FLOWTASK — LOG DE DIAGNÓSTICO DE PROCESSO/);
assert.match(result,/2026-11-14T10:00:00.000Z/);
assert.match(result,/ProcessTask.clientName = "CLIENTE TESTE"/);
assert.match(result,/ProcessTask.customFields.Venda = "2204"/);
assert.match(result,/ProcessTask.customFields.Observação = \[VAZIO/);
assert.match(result,/ProcessTask.adminCancellationData.additionalRevenues\[0\]\.amount = 0/,'Zero é preservado');
assert.match(result,/ProcessTask.adminCancellationData.refundBaseAmount = 900/);
assert.match(result,/ProcessTask.comments\[0\]/,'Comentários originais integram o instantâneo');
assert.match(result,/ProcessTask.documents = \[LISTA: 0 item\(ns\)\]/);
assert.match(result,/BASE DISPONÍVEL PARA RESTITUIÇÃO/);
assert.match(result,/FONTE ÚNICA DOS CÁLCULOS/);
assert.match(result,/Resumo final PDF: src\/utils\/appendFinancialSummary.ts/);
assert.match(result,/IPTU legado não confirmado/);
assert.match(result,/Destin[oa]:/,'Valores possuem vínculo de consumo');
assert.match(result,/Dados pessoais/gi,'O log alerta que o conteúdo é confidencial');
assert.deepEqual(task,baseline,'Gerar o log não muda valores ou comentários');
assert.ok(result.includes('[AUSENTE — não cadastrado]'),'Ausência é distinta de zero');

const invalid=structuredClone(task) as ProcessTask;
invalid.distratoData!.retentionPercentage=120;
const invalidLog=buildProcessDiagnosticLog(invalid,[]);
assert.match(invalidLog,/CÁLCULO NÃO CONCLUÍDO/,'Cálculo inválido não impede exportar o diagnóstico');
assert.match(invalidLog,/ProcessTask\.clientName = "CLIENTE TESTE"/,'Campos brutos permanecem disponíveis após falha');
assert.match(invalidLog,/Falha ao avaliar os valores derivados/);

const malformed=structuredClone(task) as unknown as Record<string,any>;
malformed.accessToken='deveria ser omitido';
const secure=buildProcessDiagnosticLog(malformed as ProcessTask,[]);
assert.ok(!secure.includes('deveria ser omitido'),'Campos de credenciais não são exportados');
assert.match(secure,/CREDENCIAL OMITIDA/);
const detail=readFileSync('src/components/ProcessDetailModal.tsx','utf8');
assert.match(detail,/Baixar log de diagnóstico/);
assert.match(detail,/downloadProcessDiagnosticLog\(task,stages\)/);
console.log('Log completo: fontes, cálculos, relatório, zero, ausência, LGPD, sem mutação dos dados.');

const amountsLog=buildProcessDiagnosticLog({
 ...task,adminCancellationData:{...task.adminCancellationData!,provisionedAmount:1000,provisionedRefundAmount:700},
},[]);
assert.match(amountsLog,/Provisionado: cadastrado [^\n]*em ProcessTask\.adminCancellationData\.provisionedRefundAmount/);
assert.doesNotMatch(amountsLog,/Provisionado: cadastrado [^\n]*em ProcessTask\.adminCancellationData\.provisionedAmount;/);
