import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import type {AdminConferenceData,PendingItem,ProcessTask} from '../src/types';
import {
 getReviewRequirements,pendingsWithSavedReview,preserveSavedReviewPendingStateOnStageChange,
 preserveTerminalReviewPendingStatusesOnStageChange,
 synchronizeReviewPendings,normalizeReviewReopenMarkers,
} from '../src/utils/reviewPendings';

const now='2026-11-18T13:30:00.000Z';
const conference:AdminConferenceData={
 documents:[
  {id:'doc-12',name:'Documentação recebida',checked:true},
  {id:'doc-2',name:'Documento não entregue',checked:false},
  {id:'doc-3',name:'Documento dispensado',checked:false,notApplicable:true},
  {id:'doc-13',name:'Comentário CAPYS',checked:true},
 ],
 rules:[{id:'conf-1',title:'Conferência finalizada',description:'',checked:true}],
 clientBlocks:[{code:'B-1',label:'Consulta liberada',description:'',checked:true,status:'liberado'}],
 hasClientBlockChecked:true,consultationResult:'SEM RESTRIÇÕES',
 resolvedPendingIds:[],reopenedPendingIds:[],statusGeral:'em_conferencia',conferidoEm:now,
};
const manual:PendingItem={
 id:'manual-1',description:'Pendência operacional legítima',assignee:'Equipe',
 createdAt:now,deadline:now,status:'pendente',
};
const item=(id:string,status:PendingItem['status'],completedAt?:string):PendingItem=>({
 id,description:id,assignee:'Equipe de Revisão',
 createdAt:now,deadline:now,status,completedAt,
 stageId:'revisao',stageName:'Revisão',
});
const task={
 id:'process-check',category:'Distrato Unilateral',currentStageId:'revisao',
 currentAssignee:'Conferente',currentStageStartedAt:now,
 adminCancellationData:{conferenceData:conference},
 customFields:{'CAMINHO DO PROCESSO':'/servidor/processos/1'},
 pendings:[
  manual,item('review-pending:doc:doc-12','pendente'),
  item('review-pending:doc:doc-2','pendente'),
  item('review-pending:doc:doc-3','pendente'),
  item('review-pending:doc:doc-13','concluida',now),
  item('review-pending:rule:conf-1','concluida',now),
 ],
} as unknown as ProcessTask;
const initial=structuredClone(task);
assert.equal(getReviewRequirements(task,conference).find(r=>r.id==='review-pending:doc:doc-12')?.done,true);
const updated=preserveSavedReviewPendingStateOnStageChange(task);
assert.equal(updated.pendings.find(p=>p.id==='review-pending:doc:doc-12')?.status,'concluida',
 'Conferido no Firestore não volta para pendente no avanço');
assert.equal(updated.pendings.find(p=>p.id==='review-pending:doc:doc-2')?.status,'pendente',
 'Documento não conferido continua pendente');
assert.equal(updated.pendings.find(p=>p.id==='review-pending:doc:doc-3')?.status,'cancelada',
 'Dispensa expressa cancela a pendência');
assert.equal(updated.pendings.find(p=>p.id==='review-pending:doc:doc-13')?.completedAt,now,
 'Data de conclusão do CAPYS não é apagada');
assert.deepEqual(updated.pendings[0],manual,
 'Pendência manual não pode ser alterada pelo checklist');
assert.deepEqual(task,initial,'Revalidar avanço não modifica o processo de origem');

// A próxima etapa altera apenas dados operacionais; nunca recria o checklist.
const stageMoved={...updated,currentStageId:'pagamento',currentStageStartedAt:'2026-11-18T14:30:00.000Z'};
assert.strictEqual(preserveSavedReviewPendingStateOnStageChange(stageMoved),stageMoved,
 'Segunda navegação deve ser idempotente');
assert.deepEqual(pendingsWithSavedReview(stageMoved).map(p=>p.status),updated.pendings.map(p=>p.status));
const withoutPending={...task,pendings:[]};
assert.strictEqual(preserveSavedReviewPendingStateOnStageChange(withoutPending),withoutPending,
 'Avançar etapa não cria checklist quando a Revisão não materializou pendências');

// Reabertura legítima é mantida quando o checklist também está desmarcado.
const reopenedConference:AdminConferenceData={
 ...conference,
 documents:conference.documents.map(d=>d.id==='doc-12'?{...d,checked:false}:d),
 reopenedPendingIds:['review-pending:doc:doc-12'],
};
const reopened:ProcessTask={...updated,adminCancellationData:{...updated.adminCancellationData!,conferenceData:reopenedConference}};
assert.equal(preserveSavedReviewPendingStateOnStageChange(reopened)
 .pendings.find(p=>p.id==='review-pending:doc:doc-12')?.status,'concluida',
 'Trocar etapa não aplica reabertura do checklist sobre pendência já concluída');
const savedReopened=synchronizeReviewPendings(reopened,reopenedConference,now);
assert.equal(savedReopened.find(p=>p.id==='review-pending:doc:doc-12')?.status,'pendente',
 'Salvar Revisão explicitamente é a operação que autoriza reabrir');
const movedAfterReopen=preserveSavedReviewPendingStateOnStageChange({
 ...reopened,pendings:savedReopened,
});
assert.equal(movedAfterReopen.pendings.find(p=>p.id==='review-pending:doc:doc-12')?.status,'pendente',
 'Trocar etapa também não encerra uma reabertura já salva');

// Múltiplas movimentações não devem recriar pendências terminadas mesmo que
// um checklist antigo ou outra sessão ainda tenha indicadores divergentes.
const terminalEntries=[
 item('review-pending:doc:doc-12','concluida',now),
 item('review-pending:doc:doc-3','cancelada'),
 item('review-pending:doc:doc-13','concluida',now),
 item('review-pending:rule:conf-1','concluida',now),
];
const staleConference:AdminConferenceData={
 ...conference,
 documents:conference.documents.map(doc=>({...doc,checked:false,notApplicable:false})),
 rules:conference.rules.map(rule=>({...rule,checked:false,notApplicable:false})),
 reopenedPendingIds:terminalEntries.map(p=>p.id),
 resolvedPendingIds:[],
};
const completedTask={...task,
 adminCancellationData:{...task.adminCancellationData!,conferenceData:staleConference},
 pendings:[manual,...terminalEntries],
};
const beforeTransition=structuredClone(completedTask);
const firstTransition=preserveSavedReviewPendingStateOnStageChange({
 ...completedTask,currentStageId:'em-pagamento',
});
const secondTransition=preserveSavedReviewPendingStateOnStageChange({
 ...firstTransition,currentStageId:'arquivo',
});
assert.deepEqual(firstTransition.pendings,completedTask.pendings,
 'Não voltar status de revisão encerrada ao alterar a etapa');
assert.deepEqual(secondTransition.pendings,completedTask.pendings,
 'Alterações sucessivas não materializam ou reabrem itens');
assert.deepEqual(completedTask,beforeTransition,'Não modificar o estado de origem');
assert.ok(firstTransition.pendings.every(p=>p.id!=='review-pending:doc:doc-2'),
 'Nenhuma pendência ausente é recriada pela troca de etapa');
for(const category of ['Distrato Unilateral','Distrato Bilateral'] as const){
 const selected={...completedTask,category};
 assert.deepEqual(preserveSavedReviewPendingStateOnStageChange(selected).pendings,
  selected.pendings,'Não reabrir pendências encerradas para '+category);
}
assert.deepEqual(preserveSavedReviewPendingStateOnStageChange({
 ...completedTask,adminCancellationData:undefined,
}).pendings,completedTask.pendings,
 'A ausência de checklist não pode resetar pendências que já foram concluídas');

// Mesmo que o navegador retorne status obsoleto ao mudar a etapa,
// a versão terminal já confirmada no Firestore prevalece na transação.
const confirmedOnServer=[
 item('review-pending:doc:doc-12','concluida',now),
 item('review-pending:doc:doc-3','cancelada'),
 item('review-pending:doc:doc-2','pendente'),
 manual,
];
const staleIncoming=[
 {...confirmedOnServer[0],status:'pendente' as const,completedAt:undefined,notes:'Nota atualizada sem reabertura'},
 {...confirmedOnServer[1],status:'pendente' as const},
 confirmedOnServer[2],
 {...manual,status:'concluida' as const,completedAt:now},
];
const protectedEntries=preserveTerminalReviewPendingStatusesOnStageChange(confirmedOnServer,staleIncoming);
assert.equal(protectedEntries[0].status,'concluida','Concluir no servidor é definitivo durante avanço');
assert.equal(protectedEntries[0].completedAt,now,'Manter a data de conclusão confirmada');
assert.equal(protectedEntries[0].notes,'Nota atualizada sem reabertura','Conservar edição legítima de outro campo');
assert.equal(protectedEntries[1].status,'cancelada','Dispensa no servidor não reabre por status local antigo');
assert.equal(protectedEntries[2].status,'pendente','Itens realmente pendentes não são descartados');
assert.equal(protectedEntries[3].status,'concluida','Pendências manuais não são alteradas');
assert.deepEqual(confirmedOnServer[0],item('review-pending:doc:doc-12','concluida',now));
assert.equal(protectedEntries.length,confirmedOnServer.length,'Não gerar novas pendências');
const newlyReopenedOnServer=confirmedOnServer.map(p=>p.id==='review-pending:doc:doc-12'
 ?{...p,status:'pendente' as const,completedAt:undefined}:p);
assert.equal(preserveTerminalReviewPendingStatusesOnStageChange(newlyReopenedOnServer,staleIncoming)[0].status,'pendente',
 'Reabertura que já foi confirmada no servidor permanece válida');

const sharedSource=readFileSync('src/services/sharedProcesses.ts','utf8');
assert.match(sharedSource,/preserveTerminalReviewPendingStatusesOnStageChange\(current\.pendings\|\|\[\],reconciledPendings\|\|\[\]\)/,
 'Conferir estados terminais contra snapshot Firestore dentro da transação');
assert.match(sharedSource,/preserveSavedReviewPendingStateOnStageChange\(mergedTask\)/,
 'Salvar mudança de etapa continua usando proteção reutilizável da revisão');

// Regressões de fluxo: ADM não usa o checklist do próprio draft;
// após confirmação, Revisão limpa apenas seu escopo de sessão.
const form=readFileSync('src/components/CancelamentoAdminTab.tsx','utf8');
assert.ok(form.includes('task.id}:${mode}:${adminDraftSourceVersion'),
 'Os rascunhos de Cancelamento ADM e Revisão precisam ser isolados');
const reviewSave=form.slice(form.indexOf("if(mode==='review'){"),form.indexOf('const data: AdministrativeCancellationData'));
assert.match(reviewSave,/clearSessionDraftScope\(userId,draftScope\)/,
 'Revisão salva não pode reidratar campos anteriores ao Firestore');
assert.match(form,/conferenceData:task\.adminCancellationData\?\.conferenceData/,
 'Salvar ADM usa sempre a revisão confirmada no processo');
const modal=readFileSync('src/components/ProcessDetailModal.tsx','utf8');
assert.match(modal,/adminCancellationData:savedFromReview\?adminCancellationData:/,
 'Handler impede que Save ADM sobrescreva a Revisão');
const shared=readFileSync('src/services/sharedProcesses.ts','utf8');
assert.match(shared,/stageChanged[\s\S]*?preserveSavedReviewPendingStateOnStageChange\(mergedTask\)/,
 'Transição individual concilia apenas pendências salvas');
assert.match(shared,/task:clean\(preserveSavedReviewPendingStateOnStageChange\(withApprovalPending\)\)/,
 'Em lote também preserva a pendência especial de encaminhamento sem recriar checklist');
assert.match(shared,/synchronizeApprovalForwardingPending\(updated,stages,nowIso,task\)/,
 'Transição em lote preserva a mesma regra');
console.log('Revisão salva, transição de etapa, reabertura explícita e escopos de rascunho: OK.');

const conflictingMarkers={...conference,reopenedPendingIds:['review-pending:doc:doc-12','review-pending:rule:conf-1','review-pending:doc:doc-2','review-pending:doc:doc-3']};
const normalized=normalizeReviewReopenMarkers(task,conflictingMarkers);
assert.deepEqual(normalized.reopenedPendingIds,['review-pending:doc:doc-2']);
const saved=synchronizeReviewPendings(task,normalized,now);
assert.equal(saved.find(p=>p.id==='review-pending:doc:doc-12')?.status,'concluida');
assert.equal(saved.find(p=>p.id==='review-pending:doc:doc-3')?.status,'cancelada');
assert.equal(saved.find(p=>p.id==='review-pending:doc:doc-2')?.status,'pendente');
assert.match(sharedSource,/conferenceData:current\.adminCancellationData\?\.conferenceData/);
