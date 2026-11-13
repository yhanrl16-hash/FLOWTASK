import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import type {ProcessTask} from '../src/types';
import {preserveFirestoreWorkflowState} from '../src/services/safeSheetSync';
import {reconcileProcessFields} from '../src/utils/processFieldReconciliation';

const canonical={
 id:'proc-101',processNumber:'PROC-2026-0101',currentStageId:'approval-02',
 currentStageStartedAt:'2026-11-13T13:00:00.000Z',
 currentStageDeadlineAt:'2026-11-15T13:00:00.000Z',
 timers:[{id:'timer-new',stageId:'approval-02'}],
 history:[{id:'hist-new',newStageName:'Aguardando Aprovação'}],
 approvals:[{id:'approval-new',decision:'aprovado'}],
 isOverdueEver:true,
 completionRegistration:undefined,
 slaPause:{totalPausedMs:0},
 clientName:'Titular atual',
} as unknown as ProcessTask;
const staleSheet={
 ...canonical,
 currentStageId:'review-01',
 currentStageStartedAt:'2026-11-10T13:00:00.000Z',
 currentStageDeadlineAt:'2026-11-12T13:00:00.000Z',
 timers:[{id:'timer-old',stageId:'review-01'}],
 history:[{id:'hist-old',newStageName:'Conferência'}],
 approvals:[],
 isOverdueEver:false,
 clientName:'Titular atualizado na planilha',
} as unknown as ProcessTask;
const restored=preserveFirestoreWorkflowState(canonical,staleSheet);
assert.equal(restored.currentStageId,'approval-02','Atualizar a página ou planilha não pode reverter etapa');
assert.equal(restored.currentStageStartedAt,canonical.currentStageStartedAt);
assert.equal(restored.currentStageDeadlineAt,canonical.currentStageDeadlineAt);
assert.deepEqual(restored.timers,canonical.timers);
assert.deepEqual(restored.history,canonical.history);
assert.deepEqual(restored.approvals,canonical.approvals);
assert.equal(restored.isOverdueEver,true);
assert.equal(restored.clientName,'Titular atualizado na planilha','Dados não operacionais continuam conciliáveis');
assert.equal(staleSheet.currentStageId,'review-01','A origem externa não é alterada em memória');
assert.throws(()=>preserveFirestoreWorkflowState(canonical,{...staleSheet,id:'outro-id'}),/Conflito na identidade/);
assert.throws(()=>preserveFirestoreWorkflowState(canonical,{...staleSheet,processNumber:'outro-processo'}),/Conflito na identidade/);

// A gravação concorrente independente preserva a etapa mais recente do servidor.
const baseline={id:'proc-101',currentStageId:'review-01',clientName:'Titular'};
const edited={...baseline,clientName:'Titular editado'};
const onServer={...baseline,currentStageId:'approval-02'};
assert.equal(reconcileProcessFields(baseline,edited,onServer).currentStageId,'approval-02');

const sync=readFileSync('src/services/safeSheetSync.ts','utf8');
const app=readFileSync('src/App.tsx','utf8');
assert.ok(sync.includes('const canonical=merged.map(task=>'), 'Reconciliar antes de exportar ou retornar dados da planilha');
assert.ok(sync.includes('syncAllTasksToSpreadsheet(token, sheetId, canonical, stages)'), 'Exportar somente a etapa operacional canônica');
assert.ok(app.includes('latest?preserveFirestoreWorkflowState(latest,row):row'), 'Proteger etapa que mudou enquanto a consulta externa estava em andamento');
assert.ok(app.includes('remoteBaseline.current=new Map(remote.map'), 'Firestore continua sendo fonte da lista compartilhada');
console.log('Etapas: atualizações e recarregamentos preservam etapa, timers, histórico e aprovações do Firestore.');
