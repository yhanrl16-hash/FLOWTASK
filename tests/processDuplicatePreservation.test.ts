import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import type {ProcessTask} from '../src/types';
import {adviseDuplicatePreservation,processMovementEvidence} from '../src/utils/processDuplicatePreservation';
import {findDuplicateReviewPairs,importedDuplicateReview} from '../src/utils/processDuplicateReview';

const task=(id:string,extra:Partial<ProcessTask>={}):ProcessTask=>({
 id,processNumber:'PROC-2026-'+id,category:'Distrato Unilateral',
 enterprise:'A5',loteamento:'JARDIM DOS IPES',quadra:'12',lote:'03',
 clientId:'100',clientName:'CLIENTE TESTE',clientDoc:'12345678909',
 companySpe:'A5 EMPREENDIMENTOS',customFields:{Venda:'2233'},
 currentStageId:'revisao',timers:[],comments:[],pendings:[],documents:[],
 approvals:[],history:[],auditLogs:[],
 ...extra,
} as ProcessTask);

const openingHistory:ProcessTask['history'][number]={
 id:'opening',timestamp:'2026-11-01T10:00:00.000Z',user:'Operador',
 previousStageName:'Criação',newStageName:'Aguardando Conferência',
 reason:'Abertura de processo: Distrato Unilateral',
};
const openingTimer:ProcessTask['timers'][number]={
 id:'initial-sla',stageId:'aguardando',stageName:'Aguardando Conferência',
 startedAt:'2026-11-01T10:00:00.000Z',deadlineAt:'2026-11-03T10:00:00.000Z',
 status:'em_andamento',elapsedMs:0,
};
const openingComments:ProcessTask['comments']=[
 {id:'comm-official-1',authorName:'Operador',authorRole:'Administrador',
  createdAt:'2026-11-01T10:00:00.000Z',content:'Comentário Oficial Gerado',
  isResolved:false},
 {id:'comm-init-1',authorName:'Operador',authorRole:'Administrador',
  createdAt:'2026-11-01T10:00:00.000Z',
  content:'Processo cadastrado na categoria "Distrato Unilateral" por Operador. Timer de 48h iniciado.',
  isResolved:true},
];
const onlyCreated=task('001',{
 history:[openingHistory],timers:[openingTimer],comments:openingComments,
 generatedProcessComment:'Comentário Oficial Gerado',
 auditLogs:[{id:'log-init',timestamp:'2026-11-01T10:00:00.000Z',
 user:'Operador',action:'Criação de Processo'}],
});
const createdEvidence=processMovementEvidence(onlyCreated);
assert.equal(createdEvidence.score,0,'Cadastro automático, timer inicial e comentários gerados não comprovam movimentação');
assert.equal(createdEvidence.stageChanges,0);
assert.equal(createdEvidence.completedSlaTimers,0);
assert.equal(createdEvidence.authoredComments,0);
assert.equal(createdEvidence.auditEvents,0);
assert.equal(adviseDuplicatePreservation(onlyCreated,task('002')).status,'conferencia_manual',
 'Dois processos vazios não devem gerar uma escolha arbitrária');

const moved=task('003',{
 history:[openingHistory,
  {id:'stage-2',timestamp:'2026-11-02T10:00:00.000Z',user:'Revisor',
   previousStageName:'Aguardando Conferência',newStageName:'Em Conferência',reason:'Conferido'},
  {id:'stage-3',timestamp:'2026-11-03T10:00:00.000Z',user:'Revisor',
   previousStageName:'Em Conferência',newStageName:'Aguardando Aprovação',reason:'Revisão encerrada'},
 ],
 timers:[openingTimer,
  {...openingTimer,id:'final-1',status:'concluido_no_prazo',endedAt:'2026-11-02T09:50:00.000Z'},
  {...openingTimer,id:'final-2',status:'concluido_com_atraso',endedAt:'2026-11-03T11:00:00.000Z'}],
 slaPause:{pausedAt:'2026-11-02T16:00:00.000Z',totalPausedMs:30*60*1000},
 comments:[...openingComments,
  {id:'user-comment',authorName:'Revisor',authorRole:'Administrador',content:'Conferi os documentos.',
   createdAt:'2026-11-02T12:00:00.000Z',isResolved:false},
  {id:'system-generated',authorName:'Sistema',authorRole:'Sistema',content:'Mudança automática de etapa',
   createdAt:'2026-11-03T10:00:00.000Z',isResolved:false},
 ],
 documents:[{id:'d1',name:'Laudo.pdf',fileType:'pdf',size:'1 MB',
  uploadedAt:'2026-11-02T12:00:00.000Z',uploadedBy:'Revisor',
  stageName:'Em Conferência',version:2,versionHistory:[
   {version:1,uploadedAt:'2026-11-01',uploadedBy:'Revisor',stageName:'Abertura',size:'1 MB'},
   {version:2,uploadedAt:'2026-11-02',uploadedBy:'Revisor',stageName:'Em Conferência',size:'1 MB'},
  ]}],
 pendings:[{id:'p1',description:'Conferir custas',assignee:'Revisor',createdAt:'2026-11-02',
  deadline:'2026-11-05',status:'concluida',completedAt:'2026-11-03'}],
 approvals:[{id:'app1',deciderName:'Gestor',decision:'aprovado',justification:'OK',
  decidedAt:'2026-11-03T14:00:00.000Z',stageName:'Aguardando Aprovação'}],
 payment:{requestedAt:'2026-11-03T15:00:00.000Z',approvedAt:'2026-11-04T10:00:00.000Z',
  paidAt:'2026-11-05T10:00:00.000Z'} as ProcessTask['payment'],
 auditLogs:[{id:'init-log',timestamp:'2026-11-01',user:'Operador',action:'Criação de Processo'},
  {id:'event-log',timestamp:'2026-11-03',user:'Revisor',action:'Transferência de responsável'}],
});
const evidence=processMovementEvidence(moved);
assert.equal(evidence.stageChanges,2);
assert.equal(evidence.completedSlaTimers,2);
assert.equal(evidence.authoredComments,1);
assert.equal(evidence.documentEvents,2);
assert.equal(evidence.pendingEvents,1);
assert.equal(evidence.approvalEvents,1);
assert.equal(evidence.paymentEvents,3);
assert.equal(evidence.auditEvents,1);
assert.ok(evidence.slaInterruptions>=1);
assert.ok(evidence.categories>=8);
assert.ok(evidence.score>createdEvidence.score);

const keep=adviseDuplicatePreservation(onlyCreated,moved);
assert.equal(keep.status,'priorizar');
assert.equal(keep.recommendedId,moved.id);
assert.match(keep.rationale,/PROC-2026-003/);
assert.match(keep.rationale,/etapa/);
assert.match(keep.rationale,/SLA/);
assert.equal(adviseDuplicatePreservation(moved,onlyCreated).recommendedId,moved.id,
 'Prioridade independe da ordem de comparação');
assert.equal(adviseDuplicatePreservation(moved,task('004',{...moved,id:'004'})).recommendedId,null,
 'Históricos equivalentes exigem revisão manual');

const close=task('005',{comments:[{id:'comment-5',authorName:'Analista',authorRole:'Administrativo',
 createdAt:'2026-11-03',content:'Uma observação de conferência',isResolved:false}]});
const near=task('006',{comments:[{id:'comment-6',authorName:'Analista',authorRole:'Administrativo',
 createdAt:'2026-11-03',content:'Uma observação de conferência',isResolved:false}],
 auditLogs:[{id:'audit-extra',timestamp:'2026-11-04',user:'Analista',action:'Edição de dados'}]});
assert.equal(adviseDuplicatePreservation(close,near).status,'conferencia_manual',
 'Diferença mínima entre dois históricos não autoriza indicação de exclusão');
const manyLogs=task('007',{auditLogs:Array.from({length:100},(_,i)=>({
 id:'audit-'+i,timestamp:'2026-11-04',user:'Sistema',action:'Atualização de comentários',
}))});
assert.ok(processMovementEvidence(manyLogs).score<evidence.score,
 'Volume de auditoria repetida não supera uma trilha operacional completa');

const pairs=findDuplicateReviewPairs([onlyCreated,moved]);
assert.equal(pairs.length,1);
assert.equal(pairs[0].preservation.recommendedId,'003');
assert.equal(pairs[0].preservation.first.score,0);
assert.ok(pairs[0].preservation.second.score>0);
const reverse=findDuplicateReviewPairs([moved,onlyCreated]);
assert.equal(reverse[0].preservation.recommendedId,'003');
assert.equal(importedDuplicateReview([onlyCreated],[moved]).blockedIds.has('001'),true);
assert.ok(importedDuplicateReview([onlyCreated],[moved]).details.some(msg=>msg.includes('Preservar o histórico existente')),
 'Importação avisa que o processo já cadastrado tem histórico a preservar');

const source=readFileSync('src/components/ProcessListView.tsx','utf8');
assert.match(source,/Prioridade de preservação dos processos/);
assert.match(source,/pair\.preservation\.recommendedId===task\.id/);
assert.match(source,/movement\.reasons/);
assert.match(source,/onOpenTask\(task\)/,'Os dois processos são acessíveis');
assert.match(source,/A recomendação não remove, arquiva, substitui nem transfere histórico/);
console.log('Duplicidades: preferir processo com movimentações reais; ignorar cadastro automático, exigir revisão em empates e preservar registros.');
