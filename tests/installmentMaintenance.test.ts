import assert from 'node:assert/strict';
import {simulateInstallmentMaintenance as calc} from '../src/utils/installmentMaintenance';
assert.deepEqual(calc(10001,4).rows.map(r=>r.amountCents),[250000,250000,250000,250100]);
assert.deepEqual(calc(10001.01,4).rows.map(r=>r.amountCents),[250000,250000,250000,250101]);
assert.deepEqual(calc(10001,4,'centavos').rows.map(r=>r.amountCents),[250025,250025,250025,250025]);
assert.deepEqual(calc(100,3,'centavos').rows.map(r=>r.amountCents),[3333,3333,3334]);
assert.equal(calc(0.01,4,'centavos').sumCents,1);assert.equal(calc(100.01,1).sumCents,10001);
for(const n of [0,-1,1.5,1001,NaN,Infinity])assert.throws(()=>calc(100,n));
for(const t of [0,-1,NaN,Infinity])assert.throws(()=>calc(t,4));
for(let count=1;count<=1000;count+=7)for(const mode of ['reais','centavos'] as const){const s=calc(10001.99,count,mode);assert.equal(s.sumCents,1000199);assert.ok(s.rows.every(r=>Number.isSafeInteger(r.amountCents)&&r.amountCents>=0));}
console.log('Manutenção de parcelas: exemplo, centavos, resíduo final, 1 parcela, limites e fechamento exato: OK.');
