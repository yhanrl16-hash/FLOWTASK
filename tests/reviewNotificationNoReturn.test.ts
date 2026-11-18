import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import type {AdminConferenceData,ProcessTask,PendingItem} from '../src/types';
import {
 getReviewRequirements,synchronizeReviewPendings,
 preserveSavedReviewPendingStateOnStageChange,
} from '../src/utils/reviewPendings';

const date='2026-11-18T12:00:00.000Z';
const conference:AdminConferenceData={
 documents:[
  {id:'doc-10',name:'Notificação extrajudicial (quando aplicável).',checked:true,notApplicable:false},
  {id:'doc-9',name:'AR',checked:false},
 ],
 rules:[],
 clientBlocks:[
  {code:'11',label:'Clientes inelegíveis',description:'Consulta ao sistema',checked:true,status:'bloqueado'},
  {code:'05',label:'Bloqueio de inclusão',description:'Consulta ao sistema',checked:true,status:'liberado'},
  {code:'06',label:'Carta de cobrança',description:'Consulta ao sistema',checked:true,status:'nao_verificado'},
 ],
 resolvedPendingIds:[],reopenedPendingIds:[],
 hasClientBlockChecked:true,consultationResult:'Sem bloqueios impeditivos identificados no cliente',
 statusGeral:'em_conferencia',
};
const task={
 id:'test-notification',
 category:'Distrato Unilateral',
 currentStageId:'stage-2',
 currentAssignee:'Conferente',
 currentStageStartedAt:date,
 currentStageDeadlineAt:'2026-11-20T12:00:00.000Z',
 adminCancellationData:{hadCartorioNotification:false,cartorioReturnDate:'',cartorioStatus:'',conferenceData:conference},
 pendings:[],
} as unknown as ProcessTask;

const req=getReviewRequirements(task,conference);
const get=(id:string)=>req.find(r=>r.id===id);
assert.equal(get('review-pending:doc:doc-10')?.done,true,
 'Conferência da notificação não depende de retorno do cartório nem de notificação administrativa ativa');
assert.equal(get('review-pending:doc:doc-9')?.done,false,
 'Documentos não conferidos continuam pendentes');
assert.equal(get('review-pending:block:11')?.done,false,
 'Bloqueio ativo verificado continua pendente de providências, nunca liberado automaticamente');
assert.equal(get('review-pending:block:05')?.done,true,
 'Bloqueio com status liberado e marcado fica concluído');
assert.equal(get('review-pending:block:06')?.done,false,
 'Consulta marcada sem resultado explícito não pode concluir uma pendência de bloqueio');

const existing:PendingItem[]=[{
 id:'review-pending:doc:doc-10',
 description:'Notificação pendente',
 assignee:'Revisão',
 status:'pendente',
 createdAt:date,deadline:date,
}];
const fromPending=synchronizeReviewPendings({...task,pendings:existing},conference,date);
assert.equal(fromPending.find(x=>x.id==='review-pending:doc:doc-10')?.status,'concluida',
 'Ao salvar Revisão, notificação marcada conclui pendência existente sem exigir certidão');
assert.equal(fromPending.find(x=>x.id==='review-pending:block:11')?.status,'pendente',
 'Bloqueio ativo continua exigindo encaminhamento');
assert.equal(synchronizeReviewPendings(task,conference,date).some(x=>x.id==='review-pending:doc:doc-10'),false,
 'Notificação já conforme não cria pendência nova');
const afterStage=preserveSavedReviewPendingStateOnStageChange({...task,pendings:fromPending,currentStageId:'stage-3'});
assert.equal(afterStage.pendings?.find(x=>x.id==='review-pending:doc:doc-10')?.status,'concluida',
 'Avançar etapa mantém notificação revisada concluída');

// Dispensa registrada é distinta de documento realmente conferido.
const waived={...conference,documents:conference.documents.map(doc=>
 doc.id==='doc-10'?{...doc,checked:false,notApplicable:true}:doc)};
assert.equal(getReviewRequirements(task,waived).find(x=>x.id==='review-pending:doc:doc-10')?.waived,true);
assert.equal(synchronizeReviewPendings({...task,pendings:existing},waived,date)
 .find(x=>x.id==='review-pending:doc:doc-10')?.status,'cancelada');

// Testes de UI: não bloquear checkbox de notificação por dados de retorno
// e destacar a confirmação do código mesmo quando existe bloqueio ativo.
const form=readFileSync('src/components/CancelamentoAdminTab.tsx','utf8');
assert.doesNotMatch(form,/hasCartorioReturn|Retorno do cartório — obrigatório/);
assert.match(form,/disabled=\{!canEdit \|\| \(isNotApp && doc\.id!=='doc-10'\)\}/,
 'Doc-10 permite reativação diretamente pela caixa, mantendo demais dispensas independentes');
assert.match(form,/doc\.id==='doc-10'&&doc\.notApplicable\)return \{\.\.\.doc,notApplicable:false,checked:true\}/,
 'Marcar documento dispensado o reativa sem exigir confirmação cartorária');
assert.match(form,/documents: conferenceDocs,/,'Salvar Revisão preserva checkbox confirmado');
assert.match(form,/const blockReviewed = Boolean\(block\.checked&&!block\.notApplicable\)/,
 'Estilo verde indica conferência efetuada, sem presumir resultado liberado');
assert.match(form,/blockReviewed&&isBloqueado/,'Bloqueio ativo deve continuar identificado no cartão');
assert.match(form,/blockReviewed&&!isBloqueado&&!isLiberado/,
 'Conferência sem resultado exige indicação explícita de conclusão pendente');
assert.match(form,/blocksCheckedCount===clientBlocks\.length/,
 'Contador verde acompanha conferências realizadas');
assert.match(form,/hasClientBlockChecked\?'ft-review-state-text--complete'/,
 'Consulta marcada fica visualmente verde, mesmo quando falta registrar seu resultado');
console.log('Revisão: notificação sem retorno, dispensa/reativação, indicador verde e bloqueio ativo preservados OK.');
