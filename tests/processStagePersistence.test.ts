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

// O botão não pode fechar o modal após apenas atualizar o React.
const stageModal=readFileSync('src/components/StageChangeModal.tsx','utf8');
const sharedService=readFileSync('src/services/sharedProcesses.ts','utf8');
assert.ok(stageModal.includes('const confirmed=await onConfirmStageChange('),
 'A transição só confirma após aguardar a gravação');
assert.ok(stageModal.includes('if(confirmed)onClose();'),
 'O modal não fecha quando o Firestore rejeita a movimentação');
assert.ok(stageModal.includes("setSaving(true)"),'Bloquear duplo clique durante a transação');
assert.ok(stageModal.includes('O Firestore não confirmou a mudança de etapa'),
 'Falhas precisam permanecer visíveis ao operador');
assert.ok(sharedService.includes("current.currentStageId!==baseline.currentStageId"),
 'A origem da etapa deve ser verificada dentro da transação');
assert.ok(sharedService.includes('throw new Error(\'A etapa mudou em outra sessão.'),
 'Conflito concorrente não pode movimentar processo');
const sync=readFileSync('src/services/safeSheetSync.ts','utf8');
const app=readFileSync('src/App.tsx','utf8');
assert.ok(sync.includes('const canonical=merged.map(task=>'), 'Reconciliar antes de exportar ou retornar dados da planilha');
assert.ok(sync.includes('syncAllTasksToSpreadsheet(token, sheetId, canonical, stages)'), 'Exportar somente a etapa operacional canônica');
assert.ok(app.includes('latest?preserveFirestoreWorkflowState(latest,row):row'), 'Proteger etapa que mudou enquanto a consulta externa estava em andamento');
assert.ok(app.includes('remoteBaseline.current=new Map(remote.map'), 'Firestore continua sendo fonte da lista compartilhada');
assert.ok(app.includes("if(!sharedReady){"), 'Somente indisponibilidade real da lista compartilhada bloqueia a transição');
// Outros comandos administrativos podem exigir sharedError; a transição é validada isoladamente abaixo.
assert.ok(app.includes('const unsaved=pendingProcessWrites.current.get(stageTaskId);'), 'Detectar a edição anterior não confirmada do mesmo processo');
assert.ok(app.includes('saveSharedProcess(unsaved,true,currentUser.name,baseline,{recoverBeforeStageChange:true})'), 'Antes de avançar, confirmar a edição anterior preservada com conciliação');
assert.ok(app.includes("throw new Error('Você não possui permissão para esta operação."), 'Falha de permissão deve aparecer no modal');
assert.ok(app.includes("if(!newStage || newStageId===task.currentStageId)throw new Error("), 'Destino inválido fornece motivo explícito');
const transition=app.slice(app.indexOf('const handleConfirmStageChange'),app.indexOf('const handleConfirmTransfer',app.indexOf('const handleConfirmStageChange')));
assert.match(transition,/if\(!sharedReady\)/,'Aguardar leitura confirmada');
assert.doesNotMatch(transition,/if\s*\(\s*!sharedReady\s*\|\|\s*sharedError/,'Erro global anterior não pode impedir tentativa');
assert.ok(transition.includes('pendingProcessWrites.current.delete(stageTaskId)'), 'Liberar a fila somente após confirmação da gravação anterior');
assert.ok(transition.includes('pendingProcessWrites.current.get(stageTaskId)!==unsaved'), 'Não perder nova edição que chegue durante a recuperação');
assert.ok(transition.includes('task.currentStageId!==taskForStageChange.currentStageId'), 'Uma etapa alterada em outra sessão continua bloqueando a movimentação');
assert.ok(stageModal.includes('ft-stage-transition-error'), 'Preservar contorno animado vermelho no aviso');
assert.ok(app.includes('const committed=await saveSharedProcess(updatedTask,true,currentUser.name,task)'),
 'Etapa e comentário devem ser gravados diretamente na transação Firestore');
assert.ok(app.includes('if(committed.currentStageId!==newStageId)'),
 'Etapa recebida da transação deve corresponder ao destino');
assert.ok(app.includes('setTasks(previous=>previous.map(row=>row.id===task.id?committed:row))'),
 'Renderizar somente o estado confirmado da transação');

console.log('Etapas: atualizações e recarregamentos preservam etapa, timers, histórico e aprovações do Firestore.');
