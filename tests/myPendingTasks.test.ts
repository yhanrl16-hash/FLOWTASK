import assert from 'node:assert/strict';
import type {ProcessTask, Stage} from '../src/types';
import {activeProcessRemittance, getMyPendingTasks, isRoutedTo} from '../src/utils/myPendingTasks';

const stages: Stage[] = [
  {id:'stage-1',name:'Conferência',order:1,color:'#000',badgeBg:'',badgeText:''},
  {id:'stage-5',name:'Aprovação',order:5,color:'#000',badgeBg:'',badgeText:'',isApprovalStage:true},
  {id:'stage-8',name:'Financeiro',order:8,color:'#000',badgeBg:'',badgeText:'',isPaymentStage:true},
  {id:'stage-11',name:'Concluído',order:11,color:'#000',badgeBg:'',badgeText:'',isFinal:true},
  {id:'stage-custom',name:'Jurídico',order:6,color:'#000',badgeBg:'',badgeText:'',sidebarGroup:'juridico'},
];
const task = (patch: Partial<ProcessTask> = {}): ProcessTask => ({
  id:'id-1',
  processNumber:'PROC-2026-0001',
  currentAssignee:'Yhan',
  assignedAt:'2026-11-01T12:00:00Z',
  currentStageId:'stage-1',
  currentStageStartedAt:'2026-11-01T12:00:00Z',
  history:[],
  auditLogs:[],
  ...patch,
} as ProcessTask);

assert.equal(getMyPendingTasks([task()], 'YHAN', stages).length, 1, 'pendência atribuída ao usuário aparece');
assert.equal(getMyPendingTasks([task()], 'Outro', stages).length, 0, 'terceiros não aparecem');
assert.equal(getMyPendingTasks([task({currentAssignee:'Outra pessoa'})], 'Yhan', stages).length, 0, 'transferência de responsável retira da lista anterior');

for (const currentStageId of ['stage-5', 'stage-8', 'stage-11', 'stage-custom']) {
  assert.equal(getMyPendingTasks([task({currentStageId})], 'Yhan', stages).length, 0, `etapa ${currentStageId} tem aba própria`);
}
assert.equal(getMyPendingTasks([task({isArchived:true})], 'Yhan', stages).length, 0, 'arquivados saem da fila');
assert.equal(getMyPendingTasks([task({completionRegistration:{registeredAt:'2026-11-02T12:00:00Z',registeredBy:'Yhan',registeredById:'id-1',stageId:'stage-1'}})], 'Yhan', stages).length, 0, 'processos com conclusão registrada saem da fila');

const forward = task({
  remittances:[{id:'rem-1',batchId:'batch',destination:'Arquivo & Financeiro',notes:'',sentAt:'2026-11-03T12:00:00Z',sentById:'id',sentBy:'Yhan'}],
});
assert.equal(getMyPendingTasks([forward], 'Yhan', stages).length, 0, 'remessa deixa de ser pendência');
assert.equal(isRoutedTo(forward,'archive'), true, 'remessa vai para Arquivo');
assert.equal(isRoutedTo(forward,'payments'), true, 'remessa também vai para Financeiro');
assert.ok(activeProcessRemittance(forward), 'remessa ativa detectada');

const reopened = task({...forward,currentStageStartedAt:'2026-11-04T12:00:00Z'});
assert.equal(activeProcessRemittance(reopened), undefined, 'etapa mais recente substitui remessa histórica');
assert.equal(getMyPendingTasks([reopened], 'Yhan', stages).length, 1, 'processo retorna à fila se reassumido em nova etapa');

const stale = task({id:'stale',currentAssignee:'Yhan',assignedAt:'2026-11-01T12:00:00Z'});
const latest = task({id:'latest',currentAssignee:'Outra pessoa',assignedAt:'2026-11-04T12:00:00Z',processNumber:' proc-2026-0001 '});
assert.equal(getMyPendingTasks([stale, latest], 'Yhan', stages).length, 0, 'cópia antiga não reaparece depois da transferência');
assert.equal(getMyPendingTasks([stale, latest], 'Outra pessoa', stages).length, 1, 'número repetido exibe somente a cópia mais recente');
assert.equal(getMyPendingTasks([task(),task({id:'id-2',processNumber:'PROC-2026-0002'})], 'Yhan', stages).length, 2, 'processos distintos continuam visíveis');

console.log('Fila Minhas Tarefas: deduplicação, transferência, remessas e etapas OK.');
