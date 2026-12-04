import assert from 'node:assert/strict';
import {calculateJudicialScenario,judicialPaidCents,selectedJudicialScenario,type JudicialCalculation} from '../src/utils/judicialRetentionCalculation';
import {calculateInstallmentsSchedule} from '../src/utils/processCalculations';
const data:JudicialCalculation={
 paid:{principal:14185.54,interest:0,correction:2707.26,addition:58.09,discount:240.56,cession:0},
 original:{rows:[
  {id:'1',description:'Retenção da entrada',mode:'percent',basis:'free',base:1176.24,percent:100},
  {id:'2',description:'Retenção das parcelas',mode:'percent',basis:'free',base:15534.09,percent:50},
 ]},
 addendum:{rows:[
  {id:'3',description:'Retenção do valor pago',mode:'percent',basis:'paid',percent:46.48},
  {id:'4',description:'Ajuste de centavos',mode:'fixed',basis:'free',amount:0.08},
 ]},
 selected:'addendum',previousRefund:8943.29
};
assert.equal(judicialPaidCents(data.paid),1671033);
const original=calculateJudicialScenario(data.paid,data.original);
assert.deepEqual(original.rows.map(r=>r.amountCents),[117624,776705]);
assert.equal(original.retainedCents,894329);
assert.equal(original.refundCents,776704);
const addendum=selectedJudicialScenario(data)!;
assert.deepEqual(addendum.rows.map(r=>r.amountCents),[776696,8]);
assert.equal(addendum.retainedCents,776704);
assert.equal(addendum.refundCents,894329);
assert.equal(selectedJudicialScenario({...data,selected:'original'})!.refundCents,776704);
assert.equal(selectedJudicialScenario({...data,selected:'manual'}),undefined);
const schedule=calculateInstallmentsSchedule(addendum.refundCents/100,4,'2026-12-20');
assert.deepEqual(schedule.schedule.map(row=>Math.round(row.amount*100)),[223582,223582,223582,223583]);
assert.deepEqual(schedule.schedule.map(row=>row.dueDate),['2026-12-20','2027-01-20','2027-02-20','2027-03-20']);
assert.throws(()=>calculateJudicialScenario({},data.original));
assert.throws(()=>calculateJudicialScenario(data.paid,{rows:[]}));
assert.equal(calculateJudicialScenario({principal:100},{rows:[{id:'x',description:'Retenção',mode:'fixed',basis:'free',amount:110}]}).balanceCents,-1000);
console.log('Acordo jurídico: bases independentes, arredondamento, aditivo e parcelas conferidos.');
