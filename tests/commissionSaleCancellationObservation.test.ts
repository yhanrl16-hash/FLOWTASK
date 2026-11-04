import assert from 'node:assert/strict';
import {
 COMMISSION_SALE_CANCELLATION_OBSERVATION,
 COMMISSION_SALE_CANCELLATION_PREFIX,
 hasCommissionSaleCancellationObservation,
} from '../src/utils/commissionSaleCancellationObservation';

assert.match(COMMISSION_SALE_CANCELLATION_OBSERVATION,/VENDA DA COMISSÃO COMO CANCELADA/);
assert.match(COMMISSION_SALE_CANCELLATION_OBSERVATION,/NO SISTEMA/);
assert.equal(hasCommissionSaleCancellationObservation([]),false);
assert.equal(hasCommissionSaleCancellationObservation(undefined),false);
assert.equal(hasCommissionSaleCancellationObservation([{content:'Observação de outra etapa'}]),false);
assert.equal(hasCommissionSaleCancellationObservation([
 {content:`${COMMISSION_SALE_CANCELLATION_PREFIX} ${COMMISSION_SALE_CANCELLATION_OBSERVATION}`},
]),true);
console.log('Observação obrigatória pós-aprovação e prevenção de duplicidade: OK.');
