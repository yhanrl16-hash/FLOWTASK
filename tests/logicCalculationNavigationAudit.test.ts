import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import type {ProcessTask,Stage} from '../src/types';
import {buildFinancialSummary} from '../src/utils/financialSummary';
import {generateOfficialAdministrativeComment} from '../src/utils/officialProcessComment';
import {buildProcessDiagnosticLog} from '../src/utils/processDiagnosticLog';
import {moveDashboardWindowInGrid} from '../src/utils/dashboardWindowLayout';

const stamp=new Date('2026-11-18T12:40:07.215Z');
const task={
 id:'audit-test',processNumber:'PROC-TEST',taskName:'Processo de teste',
 category:'Distrato Unilateral',currentStageId:'finance',currentAssignee:'Operador',
 clientId:'000',clientName:'PESSOA TESTE',enterprise:'B1E02',quadra:'19',lote:'23',
 openedAt:'2026-11-14T12:03:51Z',currentStageStartedAt:'2026-11-17T19:52:56Z',
 expectedEndAt:'2026-11-16T15:03:00Z',
 paymentDate:'2026-11-25',paymentProcessNumber:'0000',
 comments:[],documents:[],pendings:[],auditLogs:[],history:[],timers:[],approvals:[],
 customFields:{},distratoData:{
  totalPaidAmount:0,paidPrincipalAmount:0,totalToReceive:0,retentionPercentage:20,
  calculatedRetentionAmount:0,
 },
 adminCancellationData:{
  refundBaseAmount:0,iptuBaseValue:549.87,iptuAdminRate:10,iptuYearDivisor:360,
  calculationDate:'2026-11-12',saleDate:'2025-11-23',iptuPendingAmount:530.93,
  costRevenueItems:[
   {id:'one',costTypeId:'carta-cobranca-adm',description:'Carta de cobrança ADM',amount:33.45,discountFromRefund:false},
   {id:'two',costTypeId:'carta-cobranca-adm',description:'Carta de cobrança ADM',amount:153.70,discountFromRefund:false},
  ],
  provisionedRefundAmount:-718.08,
  importedFinancials:{basis:'pre-update',provisioned:0,costs:0},
  conferenceData:{
   documents:[{id:'doc-1',name:'Checklist',checked:true}],
   rules:[{id:'conf-10',title:'Conferir parcelas',description:'',checked:true}],
   clientBlocks:[],hasClientBlockChecked:false,consultationResult:'',
   reopenedPendingIds:['review-pending:doc:doc-1','review-pending:rule:conf-10'],
  },
 },
} as unknown as ProcessTask;
const original=structuredClone(task);
const financial=buildFinancialSummary(task);
assert.equal(financial.period.daysElapsed,316,'Período inclusivo de IPTU');
assert.equal(financial.period.proportionalAmount,482.66);
assert.equal(financial.period.adminFeeAmount,48.27);
assert.equal(financial.deductionsTotal,718.08);
assert.equal(financial.provisioned,0,'Valor a restituir nunca fica negativo');
assert.equal(financial.accountingBalance,-718.08,'Saldo bruto continua disponível para auditoria');
const comment=generateOfficialAdministrativeComment(task);
assert.match(comment,/CLIENTE TEM VALOR A SER RESTITUIDO: NAO/);
assert.match(comment,/PROVISIONADO:\s*R\$\s*0,00/,
 'Comentário oficial deve mostrar zero quando base menos despesas é negativa');
assert.doesNotMatch(comment,/PROVISIONADO:.*718,08/,
 'Saldo negativo bruto não pode aparecer como restituição ao cliente');
const log=buildProcessDiagnosticLog(task,[{id:'finance',name:'Programação Financeira'} as Stage],stamp);
for(const signal of [
 'SALDO CONTÁBIL NEGATIVO','CRONOLOGIA:','ORIGEM CSV:',
 'PAGAMENTO: número de processo','REVISÃO: 2 item(ns)',
])assert.ok(log.includes(signal),'Diagnóstico deve sinalizar '+signal);
assert.deepEqual(task,original,'Auditoria não altera os valores persistidos');

// O seletor funciona independentemente do direito de reordenar.
const dashboard=readFileSync('src/components/DashboardWindowLayout.tsx','utf8');
assert.ok(dashboard.includes('Alternar entre janelas da Dashboard'));
assert.ok(dashboard.includes('if(!isAdmin||!showControls)return switcher;'));
assert.ok(dashboard.includes('element.scrollIntoView'));
assert.ok(dashboard.includes('Desbloquear janelas'));
const layout={alpha:{order:0,locked:false},beta:{order:1,locked:false}};
const swapped=moveDashboardWindowInGrid(layout,['alpha','beta'],'alpha',1);
assert.equal(swapped.alpha.order,1);
assert.equal(swapped.beta.order,0);

const detail=readFileSync('src/components/ProcessDetailModal.tsx','utf8');
assert.match(detail,/handleProcessTabKeyDown/);
assert.match(detail,/selectProcessTab\(tab\.id as typeof activeTab\)/);
assert.match(detail,/role="tabpanel"/);
assert.match(detail,/aria-controls="flowtask-process-active-panel"/);
console.log('Auditoria financeira, indicadores de divergência e alternância entre janelas/abas: OK.');
