import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {
 ProcessFieldConflictError,reconcileProcessWorkflowEntries,
} from '../src/utils/processFieldReconciliation';

// Regressão: o registro histórico importado do CSV mudou enquanto o operador
// estava com a janela de avanço da etapa aberta. A edição local histórica
// NÃO faz parte da movimentação e não pode substituir a versão do Firestore.
type History={id:string;timestamp:string;user:string;newStageName:string;reason?:string;comment?:string};
const csvId='csv-adm-B1E022329-history';
const prior:History={id:csvId,timestamp:'2026-11-15T08:00:00Z',user:'Importação CSV',newStageName:'Conferência',comment:'Original'};
const baseline=[prior];
const staleEdited:History={...prior,comment:'Versão intermediária importada'};
const added:History={id:'hist-next-stage',timestamp:'2026-11-18T14:00:00Z',user:'Operador',newStageName:'Programação Financeira'};
const serverUpdated:History={...prior,comment:'Atualização confirmada no Firestore'};
const concurrent:History={id:'hist-other-device',timestamp:'2026-11-18T13:00:00Z',user:'Outra sessão',newStageName:'Revisão'};

const merged=reconcileProcessWorkflowEntries(
 baseline,[added,staleEdited],[concurrent,serverUpdated],
 'history',{preserveExistingHistoryOnStageChange:true},
);
assert.deepEqual(merged.map(x=>x.id),[added.id,csvId,concurrent.id],
 'Novo evento primeiro; histórico remoto adicional é preservado');
assert.deepEqual(merged.find(x=>x.id===csvId),serverUpdated,
 'Nenhuma cópia local pode alterar o histórico CSV confirmado no Firestore');
assert.deepEqual(merged.find(x=>x.id===concurrent.id),concurrent);
assert.deepEqual(merged.find(x=>x.id===added.id),added);
assert.deepEqual(baseline,[prior],'Nunca modificar os arrays originais');

// Mesmo sem divergência do cliente, a origem do servidor permanece canônica.
const unmodified=reconcileProcessWorkflowEntries(
 baseline,[added,prior],[serverUpdated],'history',
 {preserveExistingHistoryOnStageChange:true});
assert.deepEqual(unmodified.find(x=>x.id===csvId),serverUpdated);

// Recuperação da edição pendente ANTES do avanço de etapa: a transação
// protege somente o evento inicial do CSV, sem mudar a etapa durante o retry.
const recovery=reconcileProcessWorkflowEntries(
 baseline,[staleEdited],[concurrent,serverUpdated],'history',
 {preserveImportedCsvHistoryId:csvId},
);
assert.deepEqual(recovery.map(x=>x.id),[csvId,concurrent.id]);
assert.deepEqual(recovery.find(x=>x.id===csvId),serverUpdated,
 'Reenvio pré-etapa não substitui o histórico CSV confirmado por cópia local');
assert.deepEqual(recovery.find(x=>x.id===concurrent.id),concurrent,
 'Eventos criados por outra sessão permanecem no Firestore');
assert.deepEqual(baseline,[prior],'A reconciliação não edita a versão-base');

// Apenas o evento original do CSV é read-only durante essa recuperação.
const anotherId='hist-manual-existing';
const previousManual:History={...prior,id:anotherId};
const editedManual:History={...previousManual,comment:'Mudança local'};
assert.throws(
 ()=>reconcileProcessWorkflowEntries(
  [prior,previousManual],[staleEdited,editedManual],
  [serverUpdated,previousManual],'history',
  {preserveImportedCsvHistoryId:csvId},
 ),
 (error:unknown)=>error instanceof ProcessFieldConflictError&&error.field==='history.'+anotherId,
 'Histórico comum continua append-only estrito durante a recuperação');
assert.throws(
 ()=>reconcileProcessWorkflowEntries(
  baseline,[staleEdited],[serverUpdated],'history',
  {preserveImportedCsvHistoryId:'csv-adm-OUTRA-HISTORY'},
 ),
 ProcessFieldConflictError,
 'Não relaxar um ID diferente do registro importado autorizado');
assert.throws(
 ()=>reconcileProcessWorkflowEntries(baseline,[],[serverUpdated],'history',
  {preserveImportedCsvHistoryId:csvId}),
 ProcessFieldConflictError,
 'Recuperação não pode excluir o evento inicial do CSV');
assert.throws(
 ()=>reconcileProcessWorkflowEntries(baseline,[prior,added],
  [serverUpdated,{...added,comment:'Versão de outra sessão'}],'history',
  {preserveImportedCsvHistoryId:csvId}),
 ProcessFieldConflictError,
 'Colisão de novo histórico em outro dispositivo permanece bloqueada');
assert.deepEqual(baseline,[prior],'Snapshots anteriores permanecem intocados');

// Fora do avanço de etapa, mudança arbitrária em histórico continua bloqueada.
assert.throws(
 ()=>reconcileProcessWorkflowEntries(baseline,[staleEdited],[serverUpdated],'history'),
 (error:unknown)=>error instanceof ProcessFieldConflictError&&error.field==='history.'+csvId,
 'Edições comuns não podem alterar histórico antigo');
assert.throws(
 ()=>reconcileProcessWorkflowEntries(baseline,[staleEdited],[prior],'history'),
 ProcessFieldConflictError,
 'Modo de salvamento padrão preserva comportamento append-only');

// A movimentação não pode apagar eventos preexistentes nem reutilizar IDs
// divergentes para representar um novo evento.
assert.throws(
 ()=>reconcileProcessWorkflowEntries(baseline,[added],[prior],'history',
  {preserveExistingHistoryOnStageChange:true}),
 ProcessFieldConflictError,
 'Remoção de histórico preexistente não é permitida');
assert.throws(
 ()=>reconcileProcessWorkflowEntries(baseline,[prior,{...added,comment:'Local'}],
  [prior,{...added,comment:'Servidor'}],'history',
  {preserveExistingHistoryOnStageChange:true}),
 ProcessFieldConflictError,
 'ID de evento novo duplicado continua protegido');
assert.throws(
 ()=>reconcileProcessWorkflowEntries(baseline,[added,prior],[],'history',
  {preserveExistingHistoryOnStageChange:true}),
 ProcessFieldConflictError,
 'Remoção remota de evento anterior exige intervenção');

// Timers mantêm o controle independente e não herdam a exceção do histórico.
type Timer={id:string;status:string;elapsedMs:number};
const originalTimer:Timer={id:'timer-1',status:'em_andamento',elapsedMs:0};
assert.deepEqual(
 reconcileProcessWorkflowEntries([originalTimer],
  [{...originalTimer,status:'concluido_no_prazo',elapsedMs:100}],
  [originalTimer],'timers',{preserveExistingHistoryOnStageChange:true})[0],
 {...originalTimer,status:'concluido_no_prazo',elapsedMs:100});
assert.throws(
 ()=>reconcileProcessWorkflowEntries([originalTimer],
  [{...originalTimer,status:'concluido_no_prazo'}],
  [{...originalTimer,status:'concluido_com_atraso'}],
  'timers',{preserveExistingHistoryOnStageChange:true}),
 ProcessFieldConflictError,
 'Conflito real de SLA continua bloqueado');

// Confirmar proteção de transição por etapa de origem e estado transacional.
const service=readFileSync('src/services/sharedProcesses.ts','utf8');
assert.match(service,/task\.currentStageId!==baseline\.currentStageId&&current\.currentStageId!==baseline\.currentStageId/);
assert.match(service,/preserveExistingHistoryOnStageChange:stageChanged/);
assert.match(service,/options\.recoverBeforeStageChange&&!stageChanged&&baseline/,
 'A exceção exige recuperação pré-etapa explícita e nenhuma etapa já alterada');
assert.match(service,/baseline\.csvImport\?\.source==='administrative-csv'/,
 'A fonte inicial do processo precisa ser uma importação CSV confirmada');
assert.match(service,/current\.csvImport\?\.source==='administrative-csv'/,
 'Não aplicar exceção para processo que não é CSV na base oficial');
assert.match(service,/preserveImportedCsvHistoryId:importedCsvHistoryId/,
 'Somente o identificador histórico inicial do CSV é preservado');
assert.match(service,/runTransaction\(accessDb,async tx=>/);
console.log('Histórico CSV concorrente e novo evento de etapa conciliados, sem apagar histórico ou SLA: OK.');

 // Regressão para processos criados manualmente: recuperar a edição pendente
 // sem alterar o histórico inicial confirmado e sem perder eventos novos.
 const manualRecovery=reconcileProcessWorkflowEntries(
 [previousManual],[editedManual,added],[{...previousManual,comment:'Servidor'},concurrent],
 'history',{preserveExistingHistoryOnRecovery:true});
 assert.equal(manualRecovery.find(row=>row.id===anotherId)?.comment,'Servidor');
 assert.ok(manualRecovery.some(row=>row.id===added.id));
 assert.ok(manualRecovery.some(row=>row.id===concurrent.id));
 assert.throws(()=>reconcileProcessWorkflowEntries([previousManual],[],[previousManual],
 'history',{preserveExistingHistoryOnRecovery:true}),ProcessFieldConflictError);
 assert.throws(()=>reconcileProcessWorkflowEntries([previousManual],[previousManual,added],
 [previousManual,{...added,comment:'Colisão'}],'history',{preserveExistingHistoryOnRecovery:true}),ProcessFieldConflictError);
 const reordered:History={newStageName:prior.newStageName,user:prior.user,timestamp:prior.timestamp,id:prior.id,comment:prior.comment};
 assert.deepEqual(reconcileProcessWorkflowEntries([prior],[reordered],[prior],'history'),[prior]);
 assert.match(service,/preserveExistingHistoryOnRecovery=Boolean\(options\.recoverBeforeStageChange&&!stageChanged&&baseline&&baseline\.id===current\.id&&baseline\.currentStageId===current\.currentStageId\)/);
