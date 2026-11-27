import assert from 'node:assert/strict';
import {calculateInstallmentsSchedule} from '../src/utils/processCalculations';
import {matchesLegacyIllustrativeDistrato,hasLegacyIllustrativeDraft,legacyDistratoDraftKey} from '../src/utils/legacyIllustrativeDistrato';
for(const date of ['', '2026-02-30','inválida']) assert.equal(calculateInstallmentsSchedule(123.47,2,date).schedule.length,0);
assert.equal(calculateInstallmentsSchedule(123.47,0,'2026-01-31').schedule.length,0);
const rows=calculateInstallmentsSchedule(123.47,2,'2026-01-31').schedule;
assert.deepEqual(rows.map(r=>r.dueDate),['2026-01-31','2026-02-28']);
assert.equal(Math.round(rows.reduce((sum,r)=>sum+r.amount,0)*100),12347);
assert.equal(matchesLegacyIllustrativeDistrato(undefined),false);
assert.equal(matchesLegacyIllustrativeDistrato({paidPrincipalAmount:80000,contractInterestAmount:5000,monetaryCorrectionAmount:3000}),true);
assert.equal(matchesLegacyIllustrativeDistrato({paidPrincipalAmount:80001,contractInterestAmount:5000,monetaryCorrectionAmount:3000}),false);

// Executa a mesma função síncrona chamada no primeiro render do editor.
const original:Record<string,number>={principal:80000,interest:5000,correction:3000,retentionPct:20,addition:15};
const keys:string[]=[];
const read=(key:string)=>{keys.push(key);return original[key]??0;};
assert.equal(hasLegacyIllustrativeDraft(undefined,read),true);
assert.deepEqual(keys,['principal','interest','correction']);
assert.equal(hasLegacyIllustrativeDraft(undefined,()=>0),false);
assert.equal(hasLegacyIllustrativeDraft(undefined,key=>key==='principal'?80001:original[key]??0),false);
assert.equal(hasLegacyIllustrativeDraft({paidPrincipalAmount:80000},()=>{throw Error('Não consultar rascunho quando há fonte salva');}),false);
for(const key of ['principal','interest','correction','retentionPct']){
 assert.equal(legacyDistratoDraftKey(key,true),key+'-without-example-v2');
 assert.equal(original[legacyDistratoDraftKey(key,true)]??0,0);
 assert.equal(legacyDistratoDraftKey(key,false),key);
}
assert.equal(legacyDistratoDraftKey('addition',true),'addition');
assert.equal(original.principal,80000,'Rascunho original preservado');
