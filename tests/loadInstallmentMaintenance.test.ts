import assert from 'node:assert/strict';
import {loadInstallmentMaintenance as load} from '../src/utils/loadInstallmentMaintenance';
import {simulateInstallmentMaintenance as calc} from '../src/utils/installmentMaintenance';
const a={totalAmount:10001,count:4,fixedCents:{1:200000},rows:calc(10001,4,{1:200000}).rows,updatedAt:'2026-10-19T00:00:00Z'};
const restored=load(JSON.parse(JSON.stringify(a)));assert.equal(restored.amount,'10001.00');assert.equal(restored.count,'4');assert.equal(restored.fixed[1],200000);assert.equal(calc(Number(restored.amount),Number(restored.count),restored.fixed).sumCents,1000100);
const b=load({...a,totalAmount:200,count:2,fixedCents:{2:5000},rows:calc(200,2,{2:5000}).rows});assert.equal(b.amount,'200.00');assert.equal(b.fixed[1],undefined);assert.equal(b.fixed[2],5000);
assert.deepEqual(load(),{amount:'',count:'',fixed:{}});restored.fixed[1]=0;assert.equal(a.fixedCents[1],200000);
assert.throws(()=>load({...a,fixedCents:{1:1000101}}));
console.log('Carregamento: seleção, reabertura, troca de processo, sem vínculo, dados serializados, fixações preservadas e validação: OK.');
