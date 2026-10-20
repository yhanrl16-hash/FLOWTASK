import assert from 'node:assert/strict';
import {simulateInstallmentMaintenance as calc} from '../src/utils/installmentMaintenance';
assert.deepEqual(calc(10001,4).rows.map(r=>r.amountCents),[250025,250025,250025,250025]);
assert.deepEqual(calc(100,3).rows.map(r=>r.amountCents),[3333,3333,3334]);
assert.deepEqual(calc(10001,4,{1:200000}).rows.map(r=>r.amountCents),[200000,266700,266700,266700]);
assert.deepEqual(calc(100,4,{1:1000,2:2000}).rows.map(r=>r.amountCents),[1000,2000,3500,3500]);
assert.deepEqual(calc(100,4,{1:4000}).rows.map(r=>r.amountCents),[4000,2000,2000,2000]);
assert.equal(calc(0.01,4).sumCents,1);assert.equal(calc(100.01,1).sumCents,10001);
assert.throws(()=>calc(100,4,{1:10001}));assert.throws(()=>calc(100,1,{1:9900}));assert.equal(calc(100,1,{1:10000}).sumCents,10000);
assert.throws(()=>calc(100,4,{1:-1}));assert.throws(()=>calc(100,4,{5:0}));
for(const n of [0,-1,1.5,1001,NaN,Infinity])assert.throws(()=>calc(100,n));
for(const t of [0,0.001,-1,NaN,Infinity])assert.throws(()=>calc(t,4));
for(let count=2;count<=1000;count+=7){const s=calc(10001.99,count,{1:100001});assert.equal(s.sumCents,1000199);assert.equal(s.rows[0].amountCents,100001);assert.ok(s.rows.every(r=>Number.isSafeInteger(r.amountCents)&&r.amountCents>=0));}
console.log('Parcelas editáveis: centavos, redução e aumento, múltiplas fixações, limites e fechamento exato: OK.');
