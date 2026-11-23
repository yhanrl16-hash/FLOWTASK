import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import type {PendingItem,ProcessTask} from '../src/types';
import {ProcessFieldConflictError,reconcileProcessFields,reconcileProcessPendings} from '../src/utils/processFieldReconciliation';

const stamp='2026-11-17T10:00:00.000Z';
const p=(id:string,patch:Partial<PendingItem>={}):PendingItem=>({
 id,description:'Pendência '+id,assignee:'Equipe',createdAt:stamp,deadline:stamp,status:'pendente',...patch,
});
const first=p('review-pending:doc:01'),second=p('manual-2'),third=p('review-pending:doc:03');
const baseline=[first,second];
const local=[{...first,status:'concluida' as const,completedAt:stamp},second];
const server=[first,{...second,notes:'Documento recebido'},third];
const merged=reconcileProcessPendings(baseline,local,server);
assert.deepEqual(merged.map(item=>item.id),[first.id,second.id,third.id]);
assert.equal(merged[0].status,'concluida','Conclusão local preservada');
assert.equal(merged[0].completedAt,stamp);
assert.equal(merged[1].notes,'Documento recebido','Nota remota preservada');
assert.equal(merged[2].status,'pendente','Nova pendência remota preservada');
assert.equal(first.status,'pendente','Não mutar o snapshot original');
assert.deepEqual(reconcileProcessPendings(baseline,baseline,server),server,'Sem edição usar remoto');

const added=p('manual-nova');
assert.deepEqual(reconcileProcessPendings(baseline,[...baseline,added],server).map(x=>x.id),
 [first.id,second.id,third.id,added.id],'Mesclar inclusões independentes');
assert.deepEqual(reconcileProcessPendings(baseline,[first],baseline).map(x=>x.id),
 [first.id],'Remoção explícita sem alteração concorrente');
assert.throws(()=>reconcileProcessPendings(baseline,[first],[first,{...second,notes:'Remoto'}]),
 e=>e instanceof ProcessFieldConflictError&&e.field==='pendings.manual-2',
 'Remover pendência alterada por outro usuário não é seguro');
assert.deepEqual(reconcileProcessPendings(baseline,baseline,[first]).map(x=>x.id),
 [first.id],'Pendência apagada remotamente não retorna');
assert.throws(()=>reconcileProcessPendings(baseline,local,[second]),
 e=>e instanceof ProcessFieldConflictError&&e.field==='pendings.review-pending:doc:01',
 'Não recriar pendência removida que foi alterada no navegador');
assert.throws(()=>reconcileProcessPendings(baseline,baseline,[first,first]),/pendings.id/);
assert.throws(()=>reconcileProcessPendings(baseline,[first,first],server),/pendings.id/);
assert.throws(()=>reconcileProcessPendings(baseline,
 [{...first,status:'concluida',completedAt:stamp},second],
 [{...first,status:'cancelada'},second]),
 e=>e instanceof ProcessFieldConflictError&&e.field==='pendings.'+first.id+'.status',
 'Status incompatíveis do mesmo item exigem revisão');
const noteAndDone=reconcileProcessPendings([first],
 [{...first,status:'concluida',completedAt:stamp}],
 [{...first,notes:'Providência anexada'}]);
assert.equal(noteAndDone[0].status,'concluida');
assert.equal(noteAndDone[0].notes,'Providência anexada');
const later='2026-11-17T10:01:00.000Z';
const bothDone=reconcileProcessPendings([first],
 [{...first,status:'concluida',completedAt:later}],
 [{...first,status:'concluida',completedAt:stamp}]);
assert.equal(bothDone[0].completedAt,stamp,'Dupla conclusão converge na primeira data confirmada');

const data=(resolvedPendingIds:string[],reopenedPendingIds:string[]=[])=>({
 adminCancellationData:{conferenceData:{resolvedPendingIds,reopenedPendingIds}},
}) as unknown as ProcessTask;
const base=data(['review-pending:doc:A']);
const edited=data(['review-pending:doc:A','review-pending:doc:B']);
const remote=data(['review-pending:doc:A','review-pending:rule:C']);
const reviewMerge=reconcileProcessFields(base,edited,remote);
assert.deepEqual(reviewMerge.adminCancellationData!.conferenceData!.resolvedPendingIds,
 ['review-pending:doc:A','review-pending:rule:C','review-pending:doc:B'],
 'Resoluções de revisões concorrentes se combinam sem apagar itens alheios');
const reopened=reconcileProcessFields(
 data(['review-pending:doc:A','review-pending:doc:B']),
 data(['review-pending:doc:B'],['review-pending:doc:A']),
 data(['review-pending:doc:A','review-pending:doc:B','review-pending:doc:C']));
assert.deepEqual(reopened.adminCancellationData!.conferenceData!.resolvedPendingIds,
 ['review-pending:doc:B','review-pending:doc:C'],'Reabrir A não desfaz conclusão C');
assert.deepEqual(reopened.adminCancellationData!.conferenceData!.reopenedPendingIds,
 ['review-pending:doc:A']);
assert.deepEqual(reconcileProcessFields(data([]),data(['review-pending:doc:A']),data(['review-pending:doc:B']))
 .adminCancellationData!.conferenceData!.resolvedPendingIds,
 ['review-pending:doc:B','review-pending:doc:A']);
assert.throws(()=>reconcileProcessFields(data([]),data(['']),data(['review-pending:doc:B'])),
 /adminCancellationData.conferenceData.resolvedPendingIds/,
 'Identificadores inválidos não são mesclados');

const service=readFileSync('src/services/sharedProcesses.ts','utf8');
const app=readFileSync('src/App.tsx','utf8');
assert.ok(service.includes('reconcileProcessPendings('),'A transação mescla por ID');
assert.ok(service.includes('baseline.pendings||[],payload.task.pendings||[],current.pendings||[]'));
assert.ok(service.includes('pendingEntries!==undefined?{pendings:pendingEntries}'));
assert.ok(service.includes('runTransaction(accessDb,async tx=>'));
assert.ok(app.includes('saveSharedProcess(unsaved,true,currentUser.name,baseline,{recoverBeforeStageChange:true})'),'Recuperação usa transação');
assert.ok(app.includes('setTasks(previous=>previous.map(row=>row.id===stageTaskId?recovered:row))'),'Exibir versão conciliada');
assert.ok(app.includes('saveSharedProcess(updatedTask,true,currentUser.name,task)'),'Etapa baseada na versão confirmada');
assert.ok(app.includes('pendingProcessWrites.current.get(stageTaskId)!==unsaved'),'Nova edição concorrente não é descartada');
console.log('Pendências concorrentes: inclusão, conclusão, exclusão, revisão, conflito real e movimento de etapa OK.');
