import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import type {ProcessTask,AdminConferenceData} from '../src/types';
import {isAdministrativeCancellationComplete,isAdministrativeReviewComplete} from '../src/utils/administrativeTabCompletion';
import {getReviewRequirements,synchronizeReviewPendings} from '../src/utils/reviewPendings';

const detail=readFileSync('src/components/ProcessDetailModal.tsx','utf8');
const review=readFileSync('src/components/CancelamentoAdminTab.tsx','utf8');
const nav=readFileSync('src/components/Navbar.tsx','utf8');
const app=readFileSync('src/App.tsx','utf8');
const css=readFileSync('src/index.css','utf8');

const task=(category:ProcessTask['category'],adminCancellationData?:ProcessTask['adminCancellationData'])=>
  ({category,adminCancellationData} as ProcessTask);
assert.equal(isAdministrativeCancellationComplete(task('Distrato Unilateral')),false);
assert.equal(isAdministrativeCancellationComplete(task('Distrato Unilateral',
  {inspectionPhotoDate:'',inspectionStatus:'valida'} as any)),false,'Foto ausente mantém indicador vermelho');
assert.equal(isAdministrativeCancellationComplete(task('Distrato Unilateral',
  {inspectionPhotoDate:'2026-11-17',inspectionStatus:'vencida'} as any)),false,'Vistoria vencida continua pendente');
assert.equal(isAdministrativeCancellationComplete(task('Distrato Unilateral',
  {inspectionPhotoDate:'2026-11-17',inspectionStatus:'valida',hasInspectionPhoto:false} as any)),false);
assert.equal(isAdministrativeCancellationComplete(task('Distrato Unilateral',
  {inspectionPhotoDate:'2026-11-17',inspectionStatus:'valida',hasInspectionPhoto:true} as any)),true);
assert.equal(isAdministrativeCancellationComplete(task('Distrato Bilateral',{} as any)),false);
assert.equal(isAdministrativeCancellationComplete(task('Distrato Bilateral',
  {calculationDate:'2026-11-17'} as any)),true,'O bilateral dispensa foto');
const conference:AdminConferenceData={
 documents:[{id:'doc-1',name:'Documento',checked:true},{id:'doc-13',name:'Comentário do CAPYS',checked:false}],
 rules:[{id:'conf-1',title:'Conferência',description:'Verificação',checked:true}],
 clientBlocks:[{code:'11',label:'Cadastro',description:'Sem bloqueio',checked:true,status:'liberado'}],
 hasClientBlockChecked:true,consultationResult:'Sem bloqueios impeditivos',statusGeral:'em_conferencia',
};
assert.equal(isAdministrativeReviewComplete(task('Distrato Unilateral',{conferenceData:conference} as any)),false);
const verified={...conference,documents:conference.documents.map(doc=>({...doc,checked:true})),statusGeral:'conforme' as const};
assert.equal(isAdministrativeReviewComplete(task('Distrato Unilateral',{conferenceData:verified} as any)),true);
assert.equal(isAdministrativeReviewComplete(task('Distrato Unilateral',
  {conferenceData:{...verified,documents:conference.documents}} as any)),false,'CAPYS pendente mantém luz vermelha');
assert.equal(isAdministrativeReviewComplete(task('Distrato Unilateral',
  {conferenceData:{...verified,statusGeral:'em_conferencia'}} as any)),false,'Sem salvar conclusão não apaga luz');
assert.equal(isAdministrativeReviewComplete(task('Distrato Unilateral',
  {conferenceData:{...verified,clientBlocks:[{...verified.clientBlocks[0],status:'bloqueado'}]}} as any)),false,
  'Bloqueio ativo não pode ser considerado concluído');
const reviewTask={
  ...task('Distrato Unilateral',{conferenceData:conference} as any),
  id:'capys-last-test',processNumber:'P-123',currentStageId:'review',pendings:[],currentAssignee:'Conferente',
} as ProcessTask;
const requirementIds=getReviewRequirements(reviewTask,conference).map(item=>item.id);
assert.equal(requirementIds.at(-1),'review-pending:doc:doc-13','CAPYS deve ser o último requisito');
const pendingIds=synchronizeReviewPendings(reviewTask,conference,'2026-11-17T12:00:00Z')
  .filter(item=>item.status==='pendente').map(item=>item.id);
assert.equal(pendingIds.at(-1),'review-pending:doc:doc-13','CAPYS deve ser a última pendência ativa');

assert.match(detail,/adminTabPending = !isAdministrativeCancellationComplete\(task\)/);
assert.match(detail,/reviewTabPending = !isAdministrativeReviewComplete\(task\)/);
assert.match(detail,/ft-pending-review-light/);
assert.match(css,/@keyframes ft-pending-review-blink/);
assert.match(css,/@media\(prefers-reduced-motion:reduce\)/);
const header=detail.slice(detail.indexOf('<header className="shrink-0'),detail.indexOf('</header>'));
assert.doesNotMatch(header,/<WindowGlobe/,'Somente o globo do cabeçalho do processo removido');
assert.match(detail,/<WindowGlobe\/>/,'Outros globos permanecem disponíveis');
assert.match(detail,/<HoloGlobe size=\{620\}/,'Globo ambiental não deve ser removido');
assert.doesNotMatch(header,/showZohoNotice|Consultar avisos do processo/,'Aviso Zoho não é mostrado na tela do processo');
assert.match(app,/onProcessNotification=\{handleProcessNotification\}/,'Avisos enviados ao App');
assert.match(nav,/ref=\{notificationContainerRef\}/);
assert.match(nav,/document.addEventListener\('pointerdown', closeOutside, true\)/);
assert.match(nav,/document.addEventListener\('keydown', closeOnEscape\)/);
assert.match(nav,/notificationContainerRef.current\?\.contains\(event.target\)/);

const reviewSection=review.slice(review.indexOf("{mode==='review' && ("),review.indexOf('{/* MÓDULOS DE VISTORIA & CARTÓRIO'));
const docBlock=reviewSection.slice(reviewSection.indexOf('OK 1. DOCUMENTOS'),reviewSection.indexOf('OK 2. VERIFICAÇÃO'));
assert.match(docBlock,/regularConferenceDocs.map/,'CAPYS não deve aparecer junto dos documentos');
assert.match(reviewSection,/3\. CAPYS — Comentário Oficial e Conferência Final/);
assert.match(reviewSection,/aria-label="Confirmar comentário do CAPYS"/);
assert.ok(reviewSection.indexOf('3. CAPYS — Comentário Oficial e Conferência Final')>
  reviewSection.indexOf('Registro do Resultado e Encaminhamento Obrigatório'),'CAPYS vem após os bloqueios');
assert.equal((reviewSection.match(/purpose="capys"/g)||[]).length,1);
assert.match(review,/documentPendingIds/,'Marcar Todos não altera a etapa CAPYS');
console.log('Notificações centralizadas, fechamento externo, luz vermelha e CAPYS ao final: contratos OK.');
