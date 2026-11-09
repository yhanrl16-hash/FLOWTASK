import assert from 'node:assert/strict';
import type {ProcessTask} from '../src/types';
import {titularSemValoresAReceber} from '../src/utils/iptuNoRefundComment';

const withBalance=(total:number)=>({
 category:'Distrato Unilateral',distratoData:{totalToReceive:total},adminCancellationData:{}
} as unknown as ProcessTask);
assert.equal(titularSemValoresAReceber(withBalance(200)),false,'Saldo positivo não admite a frase');
assert.equal(titularSemValoresAReceber(withBalance(0)),true,'Saldo zero admite a frase');
assert.equal(titularSemValoresAReceber(withBalance(-15.50)),true,'Saldo negativo admite a frase');
assert.equal(titularSemValoresAReceber({category:'Distrato Unilateral'} as ProcessTask),false,'Sem saldo verificável não presumir ausência de restituição');
assert.equal(titularSemValoresAReceber(undefined),false,'Sem processo não afirmar inexistência de restituição');
const afterCharges={
 category:'Distrato Unilateral',distratoData:{totalToReceive:100},
 adminCancellationData:{refundBaseAmount:100,iptuCostsAmount:150}
} as unknown as ProcessTask;
assert.equal(titularSemValoresAReceber(afterCharges),true,'Custas que tornam a restituição negativa devem ser consideradas');
console.log('IPTU/LIXO: aviso sem valores a receber somente quando saldo final <= 0.');
