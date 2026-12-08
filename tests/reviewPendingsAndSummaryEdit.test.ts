import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {getReviewRequirements,pendingsWithSavedReview,synchronizeReviewPendings} from '../src/utils/reviewPendings';
import type {ProcessTask,AdminConferenceData} from '../src/types';

const stamp='2026-11-16T10:00:00.000Z';
const review:AdminConferenceData={
 documents:[
  {id:'doc-12',name:'Checklist',checked:false},
  {id:'doc-2',name:'Documento dispensado',checked:false,notApplicable:true},
  {id:'doc-3',name:'Documento conferido',checked:true},
  {id:'doc-10',name:'Retorno do cartório',checked:true},
 ],
 rules:[
  {id:'conf-1',title:'Conferir venda',description:'Verificar vendas',checked:false,ruleCategory:'vendas_extratos'},
  {id:'conf-3',title:'Conferir vistoria',description:'Verificar foto',checked:false,ruleCategory:'vistoria'},
  {id:'conf-4',title:'Conferência dispensada',description:'Sem aplicabilidade',checked:false,notApplicable:true},
 ],
 clientBlocks:[
  {code:'11',label:'Cliente inelegível',description:'Auditar bloqueio',checked:false,status:'nao_verificado'},
  {code:'05',label:'Bloqueio dispensado',description:'N/A',checked:false,notApplicable:true,status:'nao_verificado'},
  {code:'06',label:'Bloqueio conferido',description:'Regular',checked:true,status:'liberado'},
 ],
 hasClientBlockChecked:false,
 consultationResult:'',
};
const task={
 id:'proc-01',processNumber:'P-01',category:'Distrato Unilateral',
 currentAssignee:'Conferente',currentStageId:'stage-4',
 currentStageDeadlineAt:'2026-11-20T14:00:00.000Z',
 customFields:{'CAMINHO DO PROCESSO':'/servidor/processos/proc-01'},
 adminCancellationData:{conferenceData:review,hadCartorioNotification:false},
 pendings:[{id:'manual-1',description:'Pendência manual preexistente',assignee:'Outro',createdAt:stamp,deadline:stamp,status:'em_andamento'}]
} as unknown as ProcessTask;
const generated=synchronizeReviewPendings(task,review,stamp);
assert.equal(generated[0].id,'manual-1','Pendências manuais não podem ser alteradas');
assert.equal(generated.some(p=>p.id==='review-pending:doc:doc-10'),false,'Notificação marcada não exige retorno cartorial');
const open=generated.filter(p=>p.status==='pendente');
assert.deepEqual(open.map(p=>p.id),[
 'review-pending:doc:doc-12',
 'review-pending:rule:conf-1',
 'review-pending:rule:conf-3',
 'review-pending:consultation:client-blocks',
 'review-pending:block:11',
]);
assert.ok(!generated.some(p=>p.id==='review-pending:doc:doc-2'),'Documento dispensado não cria pendência');
assert.ok(!generated.some(p=>p.id==='review-pending:rule:conf-4'),'Conferência dispensada não cria pendência');
assert.ok(!generated.some(p=>p.id==='review-pending:block:05'),'Bloqueio dispensado não cria pendência');
assert.ok(!generated.some(p=>p.id==='review-pending:doc:doc-3'),'Documento conforme não cria pendência');
assert.ok(!generated.some(p=>p.id==='review-pending:block:06'),'Bloqueio conferido não cria pendência');
assert.equal(open[0].deadline,task.currentStageDeadlineAt);
assert.equal(synchronizeReviewPendings({...task,pendings:generated},review,stamp).length,generated.length,'Não duplicar pendências em salvamentos subsequentes');
assert.equal(pendingsWithSavedReview(task).length,task.pendings.length,'Sem Salvar Revisão não criar pendências a partir de dados antigos');
assert.equal(pendingsWithSavedReview({...task,pendings:generated}).length,generated.length,'Após Salvar Revisão mostrar os registros persistidos');
assert.equal(pendingsWithSavedReview({...task,adminCancellationData:{}} as ProcessTask).length,1,'Não gerar pendências antes da primeira revisão salva');
assert.ok(getReviewRequirements(task,review).some(r=>r.description.includes('Conferência')));

const completedReview:AdminConferenceData={
 ...review,
 documents:review.documents.map(doc=>doc.id==='doc-12'?{...doc,checked:true}:doc),
 rules:review.rules.map(rule=>rule.id==='conf-1'?{...rule,checked:true}:rule),
 clientBlocks:review.clientBlocks.map(block=>block.code==='11'?{...block,notApplicable:true}:block),
 hasClientBlockChecked:true,consultationResult:'Sem bloqueios impeditivos'
};
const resolved=synchronizeReviewPendings({...task,pendings:generated},completedReview,stamp);
assert.equal(resolved.find(p=>p.id==='review-pending:doc:doc-12')?.status,'concluida');
assert.equal(resolved.find(p=>p.id==='review-pending:rule:conf-1')?.status,'concluida');
assert.equal(resolved.find(p=>p.id==='review-pending:consultation:client-blocks')?.status,'concluida');
assert.equal(resolved.find(p=>p.id==='review-pending:block:11')?.status,'cancelada');
assert.equal(resolved[0].status,'em_andamento','Pendência manual não deve ser concluída por ação na revisão');
const reopened=synchronizeReviewPendings({...task,pendings:resolved},review,stamp);
assert.equal(reopened.find(p=>p.id==='review-pending:block:11')?.status,'pendente','Item dispensado que voltou a ser obrigatório reabre a pendência');
assert.equal(reopened.filter(p=>p.id==='review-pending:block:11').length,1);
const manualDone={
 ...generated.find(p=>p.id==='review-pending:doc:doc-12')!,
 status:'concluida' as const,completedAt:stamp
};
const manualCompleted=synchronizeReviewPendings({...task,pendings:generated.map(p=>p.id===manualDone.id?manualDone:p)},review,stamp);
assert.equal(manualCompleted.find(p=>p.id===manualDone.id)?.status,'concluida','Revisão ainda não conferida não reabre tarefa concluída manualmente');
assert.equal(manualCompleted.find(p=>p.id===manualDone.id)?.completedAt,stamp);

const bilateral={...task,category:'Distrato Bilateral'} as ProcessTask;
assert.ok(!synchronizeReviewPendings(bilateral,review,stamp).some(p=>p.id==='review-pending:rule:conf-3'),'Não incluir regra de vistoria inaplicável ao bilateral');
const blockedReview:AdminConferenceData={...review,clientBlocks:review.clientBlocks.map(block=>
 block.code==='11'?{...block,status:'bloqueado' as const,checked:true}:block),
 hasClientBlockChecked:true,consultationResult:'Cliente com pendência cadastral em análise'};
const blockedList=synchronizeReviewPendings({...task,adminCancellationData:{...task.adminCancellationData,conferenceData:blockedReview}} as ProcessTask,blockedReview,stamp);
assert.equal(blockedList.find(p=>p.id==='review-pending:block:11')?.status,'pendente','Bloqueio ativo ainda requer regularização mesmo depois de conferido');
assert.equal(blockedList.find(p=>p.id==='review-pending:consultation:client-blocks')?.status,'pendente','Resultado de consulta com pendência deve permanecer na lista');
const validReturn={...task,adminCancellationData:{...task.adminCancellationData,hadCartorioNotification:true,cartorioReturnDate:'2026-11-15',cartorioStatus:'Notificado e constituído em mora'}} as ProcessTask;
assert.equal(synchronizeReviewPendings(validReturn,review,stamp).find(p=>p.id==='review-pending:doc:doc-10'),undefined,'Retorno válido conferido não vira pendência');

const modal=readFileSync('src/components/ProcessDetailModal.tsx','utf8');
const admin=readFileSync('src/components/CancelamentoAdminTab.tsx','utf8');
const summary=modal.slice(modal.indexOf('{visibleTab === \'resumo\''),modal.indexOf("{activeTab === 'maintenance'"));
assert.equal((summary.match(/<Pencil/g)||[]).length,1,'Há somente um ícone de lápis em todo o resumo');
assert.ok(summary.includes('aria-label="Editar todas as informações do resumo"'));
assert.ok(summary.includes('<ProcessClientTab task={task} showCustomFields={false} onSaveSaleModality='),'Remover lápis individuais do resumo cadastral');
assert.ok(!summary.includes('onSaveField='),'Remover lápis por campo na seção de dados específicos');
assert.ok(modal.includes('savedFromReview&&adminCancellationData.conferenceData'),'Somente Salvar Revisão pode sincronizar pendências');
assert.ok(modal.includes('visiblePendings.map'),'Pendências salvas/derivadas exibidas na aba correspondente');
assert.ok(admin.includes("handleToggleRuleNotApplicable"),'Pode dispensar regras não aplicáveis');
assert.ok(admin.includes("handleToggleBlockNotApplicable"),'Pode dispensar verificações não aplicáveis');
console.log('Revisão: pendências, dispensas, conclusão, ausência de duplicidade, revisões antigas e lápis único: OK.');

const app=readFileSync('src/App.tsx','utf8');const editor=readFileSync('src/components/EditProcessModal.tsx','utf8');
assert.match(app,/inlineRegistrationEditor=\{taskForEdit\?\.id===selectedTask\.id/);
assert.match(app,/<EditProcessModal inline/);
assert.doesNotMatch(app,/\{taskForEdit && canEditProcess\(currentUser\) && \(/);
assert.match(summary,/\{inlineRegistrationEditor\|\|<>/);
assert.match(editor,/if\(inline\)return formContent/);
assert.match(editor,/ft-summary-inline-edit/);
