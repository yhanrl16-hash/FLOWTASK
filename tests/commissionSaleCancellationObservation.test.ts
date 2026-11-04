import assert from 'node:assert/strict';
import {
 COMMISSION_SALE_CANCELLATION_OBSERVATION,
 COMMISSION_SALE_CANCELLATION_PREFIX,
 hasCommissionSaleCancellationObservation,
 hasCurrentProcessApproval,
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
console.log('Observação obrigatória pós-aprovação e prevenção de duplicidade: OK.');
