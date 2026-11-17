import assert from 'node:assert/strict';
import {
 COMMISSION_SALE_CANCELLATION_OBSERVATION,
 COMMISSION_SALE_CANCELLATION_PREFIX,
 hasCommissionSaleCancellationObservation,
 hasCurrentProcessApproval,
 shouldShowCommissionObservationInStage,
} from '../src/utils/commissionSaleCancellationObservation';

assert.match(COMMISSION_SALE_CANCELLATION_OBSERVATION,/VENDA DA COMISSÃO COMO CANCELADA/);
assert.match(COMMISSION_SALE_CANCELLATION_OBSERVATION,/NO SISTEMA/);
assert.equal(hasCommissionSaleCancellationObservation([]),false);
assert.equal(hasCommissionSaleCancellationObservation(undefined),false);
assert.equal(hasCommissionSaleCancellationObservation([{content:'Observação de outra etapa'}]),false);
assert.equal(hasCommissionSaleCancellationObservation([
 {content:`${COMMISSION_SALE_CANCELLATION_PREFIX} ${COMMISSION_SALE_CANCELLATION_OBSERVATION}`},
]),true);
const stages=[{id:'review',name:'Em Aprovação',order:1},{id:'approved',name:'Aprovado',order:2},{id:'payment',name:'Pagamento',order:3}] as any;
const task=(approvals:any[]=[],currentStageId='payment')=>({approvals,currentStageId});
assert.equal(hasCurrentProcessApproval(task([], 'payment'),stages),false,'Estar no pagamento não comprova aprovação formal');
assert.equal(hasCurrentProcessApproval(task([], 'approved'),stages),true,'Etapa explicitamente aprovada');
const approved={id:'ok',decidedAt:'2026-11-04T08:00:00Z',decision:'aprovado'};
const correction={id:'fix',decidedAt:'2026-11-04T09:00:00Z',decision:'correcao_solicitada'};
assert.equal(hasCurrentProcessApproval(task([approved]),stages),true);
assert.equal(hasCurrentProcessApproval(task([approved,correction]),stages),false,'Correção posterior suspende a observação');
assert.equal(hasCurrentProcessApproval(task([correction,approved]),stages),false,'A última decisão no tempo prevalece, não a ordem do array');

// A notificação depende SOMENTE da etapa marcada na configuração, não do histórico.
const flaggedStages=[
 {id:'review',name:'Conferência de documentos',order:1,isApprovalStage:true},
 {id:'approved',name:'Processo Aprovado',order:2,isApprovalStage:false},
 {id:'payment',name:'Pagamento',order:3,isApprovalStage:false},
] as any;
assert.equal(shouldShowCommissionObservationInStage(task([], 'review'),flaggedStages),true,
 'Mensagem visível quando a etapa atual está marcada como aprovação');
assert.equal(shouldShowCommissionObservationInStage(task([approved], 'review'),flaggedStages),true,
 'Etapa marcada pode mostrar orientação mesmo antes de mudança de fase');
assert.equal(shouldShowCommissionObservationInStage(task([approved], 'payment'),flaggedStages),false,
 'Aprovação antiga não exibe a observação na etapa de pagamento');
assert.equal(shouldShowCommissionObservationInStage(task([approved], 'approved'),flaggedStages),false,
 'Nome Aprovado sem marcação não habilita aviso');
assert.equal(shouldShowCommissionObservationInStage(task([], 'review'),[
 {...flaggedStages[0],isApprovalStage:false},...flaggedStages.slice(1),
]),false,'Desmarcar a etapa deve ocultar imediatamente a mensagem');
assert.equal(shouldShowCommissionObservationInStage(task([], 'unknown'),flaggedStages),false,
 'Etapa desconhecida não mostra aviso');

const detailSource=(await import('node:fs')).readFileSync('src/components/ProcessDetailModal.tsx','utf8');
assert.doesNotMatch(detailSource,/setTimeout\\(\\(\\)=>setShowZohoNotice/,'Avisos permanecem na Central sem temporizador de 10 segundos');
assert.doesNotMatch(detailSource,/Consultar avisos do processo/,'Não duplicar painel de avisos');
assert.match(detailSource,/onProcessNotification\\(\\{/,'Avisos usam a Central compartilhada');
assert.match(detailSource,/process-commission-observation-/,'Observação encaminhada à Central');
assert.match(detailSource,/COMMISSION_SALE_CANCELLATION_OBSERVATION\\+/,'Texto oficial da orientação preservado');
assert.match(detailSource,/zohoStatusLabel\\(zohoStatus\\)/,'Estado de sincronização enviado à Central');
console.log('Observação obrigatória pós-aprovação e prevenção de duplicidade: OK.');
