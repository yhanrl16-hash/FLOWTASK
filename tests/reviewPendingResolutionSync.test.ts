import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import type {AdminConferenceData,ProcessTask} from '../src/types';
import {getReviewRequirements,pendingsWithSavedReview,resolveReviewPendingInConference,synchronizeReviewPendings} from '../src/utils/reviewPendings';

const timestamp='2026-11-16T16:00:00.000Z';
const conference:AdminConferenceData={
  documents:[{id:'doc-12',name:'Comprovante',checked:false},{id:'doc-10',name:'Certidão do cartório',checked:false}],
  rules:[{id:'conf-2',title:'Conferir cliente',description:'Conferir contrato',checked:false}],
  clientBlocks:[{code:'11',label:'Bloqueio de cadastro',description:'Verificar bloqueio ativo',checked:true,status:'bloqueado'}],
  hasClientBlockChecked:false,
  consultationResult:'',
};
const original:ProcessTask={
  id:'pr-1',processNumber:'PR-001',category:'Distrato Unilateral',
  currentStageId:'revisao',currentAssignee:'Conferente',
  adminCancellationData:{conferenceData:conference,hadCartorioNotification:false},
  customFields:{'CAMINHO DO PROCESSO':'/servidor/processos/pr-1'},
  pendings:[],
} as unknown as ProcessTask;
const open=synchronizeReviewPendings(original,conference,timestamp);
assert.equal(open.filter(p=>p.status==='pendente').length,5);
assert.ok(open.some(p=>p.id==='review-pending:doc:doc-12'));
assert.ok(open.some(p=>p.id==='review-pending:doc:doc-10'));
assert.ok(open.some(p=>p.id==='review-pending:rule:conf-2'));
assert.ok(open.some(p=>p.id==='review-pending:block:11'));
assert.ok(open.some(p=>p.id==='review-pending:consultation:client-blocks'));

assert.ok(!synchronizeReviewPendings(original,{...conference,hasClientBlockChecked:true},timestamp)
 .some(item=>item.id==='review-pending:consultation:client-blocks'&&item.status==='pendente'));
assert.ok(open.some(item=>item.id==='review-pending:block:11'&&item.status==='pendente'));
const pendingIds=open.map(p=>p.id);
let updatedConference=conference;
for(const id of pendingIds)updatedConference=resolveReviewPendingInConference(updatedConference,id);
assert.deepEqual(updatedConference.resolvedPendingIds,pendingIds);
assert.deepEqual(updatedConference.documents,conference.documents,'A conclusão não falsifica documentos');
assert.deepEqual(updatedConference.rules,conference.rules,'A conclusão não marca regras como conferidas');
assert.deepEqual(updatedConference.clientBlocks,conference.clientBlocks,'A conclusão não elimina bloqueio ativo');
assert.equal(updatedConference.hasClientBlockChecked,conference.hasClientBlockChecked);
assert.equal(updatedConference.consultationResult,conference.consultationResult);
assert.equal(conference.resolvedPendingIds,undefined,'A origem é preservada');
const checkedTask={...original,pendings:open,adminCancellationData:{...original.adminCancellationData!,
 conferenceData:{...conference,documents:conference.documents!.map(doc=>({...doc,checked:true}))}}};
const visible=pendingsWithSavedReview(checkedTask);
assert.equal(visible.find(item=>item.id==='review-pending:doc:doc-12')?.status,'concluida');
assert.equal(visible.find(item=>item.id==='review-pending:block:11')?.status,'pendente');
assert.equal(open.find(item=>item.id==='review-pending:doc:doc-12')?.status,'pendente','A visualização preserva o registro original');
const completed=open.map(p=>({...p,status:'concluida' as const,completedAt:timestamp}));
const saved={
 ...original,
 adminCancellationData:{...original.adminCancellationData!,conferenceData:updatedConference},
 pendings:completed,
} as ProcessTask;
assert.ok(getReviewRequirements(saved,updatedConference).every(item=>item.done));
assert.equal(synchronizeReviewPendings(saved,updatedConference,timestamp).filter(p=>p.status==='pendente').length,0);
assert.equal(pendingsWithSavedReview(saved).filter(p=>p.status==='pendente').length,0,'A revisão não deve recriar pendências já resolvidas');
assert.deepEqual(
 synchronizeReviewPendings({...saved,pendings:pendingsWithSavedReview(saved)},updatedConference,timestamp)
   .map(p=>p.id),pendingIds,'Salvar de novo não duplica ou reapresenta pendências'
);
assert.equal(resolveReviewPendingInConference(updatedConference,pendingIds[0]).resolvedPendingIds?.length,5,'Resolução repetida é idempotente');
assert.throws(()=>resolveReviewPendingInConference(conference,'review-pending:doc:invalid'),/não encontrada/);

const reopenedReview:AdminConferenceData={
 ...updatedConference,
 resolvedPendingIds:updatedConference.resolvedPendingIds!.filter(id=>id!=='review-pending:rule:conf-2'),
 reopenedPendingIds:['review-pending:rule:conf-2'],
};
const reopened=synchronizeReviewPendings(saved,reopenedReview,timestamp);
assert.equal(reopened.find(item=>item.id==='review-pending:rule:conf-2')?.status,'pendente','Reabrir na Revisão deve reativar a pendência');
assert.equal(reopened.filter(item=>item.status==='pendente').length,1);
const checkedAndReopened={...updatedConference,
 documents:[{id:'doc-12',name:'Documento conferido anteriormente',checked:true}],
 rules:[{id:'conf-1',title:'Regra conferida anteriormente',checked:true}],
 clientBlocks:[{code:'11',label:'Bloqueio liberado anteriormente',checked:true,status:'liberado'}],
 reopenedPendingIds:['review-pending:doc:doc-12','review-pending:rule:conf-1','review-pending:block:11'],
};
const reopenedWhenChecked=synchronizeReviewPendings(saved,checkedAndReopened as typeof updatedConference,timestamp);
for(const id of checkedAndReopened.reopenedPendingIds){
 assert.equal(reopenedWhenChecked.find(item=>item.id===id)?.status,'pendente',
  'Item reaberto não deve ser concluído por checked histórico: '+id);
}

const finishedAgain=resolveReviewPendingInConference(reopenedReview,'review-pending:rule:conf-2');
assert.ok(!finishedAgain.reopenedPendingIds?.includes('review-pending:rule:conf-2'),'A conclusão retira o indicador de reabertura');
assert.equal(synchronizeReviewPendings({...saved,pendings:reopened},finishedAgain,timestamp)
 .find(item=>item.id==='review-pending:rule:conf-2')?.status,'concluida');

const modal=readFileSync('src/components/ProcessDetailModal.tsx','utf8');
assert.match(modal,/resolveReviewPendingInConference\(conference,pendingId\)/,'Concluir na aba Pendências atualiza a revisão no mesmo registro');
assert.match(modal,/status==='pendente'\|\|pending.status==='em_andamento'/,'Concluídas desaparecem da lista ativa');
assert.match(modal,/adminCancellationData:\{\.\.\.task\.adminCancellationData!,conferenceData:nextConference\}/,'A revisão atualizada é salva junto com a pendência');
const reviewUi=readFileSync('src/components/CancelamentoAdminTab.tsx','utf8');
assert.match(reviewUi,/resolvedPendingIds,/,'A Revisão preserva identificadores das pendências resolvidas');
assert.match(reviewUi,/reopenedPendingIds,/,'A Revisão preserva reaberturas explícitas');
assert.ok(reviewUi.includes('Resolvido em Pendências'),'A revisão distingue encerramento de conferência documental');
assert.ok(reviewUi.includes('Reabrir pendência'),'A Revisão permite reabrir itens sem alterar a origem');
console.log('Resolução bidirecional: Pendências e Revisão sincronizadas, sem pendências ressurgindo ou comprovações simuladas.');
