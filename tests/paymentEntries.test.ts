import assert from 'node:assert/strict';
import {summarizePaymentEntries,validatePaymentEntry,validPaymentDay,hasPaymentControlRecord,paymentControlEntries,isPaymentConfirmedByDate,operationalPaymentStatus,summarizeOperationalPaymentEntries} from '../src/utils/paymentEntries';
import type {ProcessPaymentEntry} from '../src/types';
const row=(other:Partial<ProcessPaymentEntry>={}):ProcessPaymentEntry=>({id:'a',parcel:'1',purpose:'IPTU',amountCents:101,plannedDate:'2026-12-10',processNumber:'123',status:'programado',paidDate:'',proof:'',updatedAt:'',updatedBy:'',...other});
assert.equal(validatePaymentEntry(row(),[]),null);
assert.ok(validatePaymentEntry(row({amountCents:0}),[]));
assert.ok(validatePaymentEntry(row({plannedDate:'2026-02-30'}),[]));
assert.ok(validatePaymentEntry(row({status:'pago'}),[]));
assert.equal(validatePaymentEntry(row({status:'pago',paidDate:'2026-12-11',proof:'recibo'}),[]),null);
assert.ok(validatePaymentEntry(row({id:'b'}),[row()]));
assert.equal(validPaymentDay('2028-02-29'),true);
const groups=summarizePaymentEntries([row(),row({id:'b',amountCents:202,status:'pago'}),row({id:'c',status:'cancelado'}),row({id:'d',plannedDate:'2026-12-12',amountCents:333})]);
assert.equal(groups.length,2);
assert.equal(groups[0].totalCents,303);
assert.equal(groups[0].paidCents,202);
assert.equal(groups[0].pendingCents,101);
assert.equal(groups[1].totalCents,333);
// A number containing several references still represents one registered amount.
const installment=row({id:'installment',parcel:'1/6',purpose:'Restituição do requerente',amountCents:168902,processNumber:'3553, 4612 E 7986',plannedDate:'2026-12-15'});
const fees=row({id:'fees',parcel:'1/1',purpose:'Honorários',amountCents:434319,processNumber:'3553',plannedDate:'2026-12-15'});
const monthly=Array.from({length:5},(_,i)=>({...installment,id:'month-'+i,parcel:String(i+2)+'/6',plannedDate:'2027-0'+String(i+1)+'-15',amountCents:i===4?168901:168902}));
const scheduled=summarizePaymentEntries([installment,fees,...monthly]);
assert.equal(scheduled.length,6);
assert.equal(scheduled[0].totalCents,603221);
assert.equal(scheduled.reduce((sum,g)=>sum+g.totalCents,0),1447730);
const partials=summarizePaymentEntries([
 {...installment,id:'part-a',processNumber:'3553',amountCents:100000,status:'pago',paidDate:'2026-12-15',proof:'recibo'},
 {...installment,id:'part-b',processNumber:'4612',amountCents:68902},
 {...installment,id:'cancelled',status:'cancelado'},
]);
assert.equal(partials[0].entries.length,2);
assert.equal(partials[0].totalCents,168902);
assert.equal(partials[0].paidCents,100000);
assert.equal(partials[0].pendingCents,68902);
console.log('paymentEntries: OK');

// A number can be linked before the due date is available, without implying payment.
const withoutDate=row({sourceId:'refund:1',purpose:'Provisionado',amountCents:45995,plannedDate:''});
assert.equal(validatePaymentEntry(withoutDate,[]),null);
assert.equal(validatePaymentEntry({...withoutDate,processNumber:'456'},[]),null);
assert.ok(validatePaymentEntry({...withoutDate,sourceId:undefined},[]));
assert.ok(validatePaymentEntry({...withoutDate,plannedDate:'2026-02-30'},[]));
assert.ok(validatePaymentEntry({...withoutDate,status:'pago',paidDate:'2026-12-02',proof:'Recibo'},[]));
assert.equal(summarizePaymentEntries([withoutDate])[0].paidCents,0);

const eligible=(entries:any[],other:any={})=>hasPaymentControlRecord({paymentEntries:entries,...other} as any);
assert.equal(eligible([withoutDate]),false);
assert.equal(eligible([row({processNumber:'pendente'})]),false);
assert.equal(eligible([row({status:'cancelado'})]),false);
assert.equal(eligible([row()]),true);
assert.equal(eligible([row({plannedDate:'',status:'pago',paidDate:'2026-12-10'})]),true);
assert.equal(eligible([],{paymentAllocations:{iptu:{paymentDate:'2026-12-10',paymentProcessNumber:'123'}}}),true);
assert.equal(eligible([],{paymentAllocations:{iptu:{paymentDate:'2026-12-10'},costs:{paymentProcessNumber:'123'}}}),false);
assert.equal(eligible([row({sourceId:'refund:1',status:'cancelado'})],{paymentDate:'2026-12-10',paymentProcessNumber:'123'}),false);
assert.equal(paymentControlEntries([withoutDate,row(),row({processNumber:'pendente'}),row({status:'cancelado'})]).length,1);

const beforeMidnight=new Date('2026-12-10T02:59:59Z');
const onDate=new Date('2026-12-10T03:00:00Z');
assert.equal(isPaymentConfirmedByDate(row(),beforeMidnight),false);
assert.equal(isPaymentConfirmedByDate(row(),onDate),true);
assert.equal(operationalPaymentStatus(row(),onDate),'Confirmado automaticamente por data');
assert.equal(isPaymentConfirmedByDate(row({processNumber:'pendente'}),onDate),false);
assert.equal(isPaymentConfirmedByDate(row({status:'cancelado'}),onDate),false);
assert.equal(isPaymentConfirmedByDate(row({plannedDate:'2026-02-30'}),onDate),false);
assert.equal(isPaymentConfirmedByDate(row({plannedDate:'2026-12-11'}),onDate),false);
const operationalRow=row();
assert.deepEqual(summarizeOperationalPaymentEntries([operationalRow,row({id:'future',plannedDate:'2026-12-11',amountCents:200}),row({id:'paid',status:'pago',amountCents:500}),row({id:'cancelled',status:'cancelado'})],onDate),{confirmedByDateCents:101,awaitingCents:200});
assert.equal(operationalRow.status,'programado');
assert.equal(operationalRow.proof,'');
assert.equal(operationalRow.paidDate,'');

import {paymentRowState,paymentSourceRowState,paymentDisplayTotals} from '../src/utils/paymentEntries';
const displayRows=[row(),row({id:'future',plannedDate:'2026-12-11',amountCents:200}),row({id:'paid',status:'pago',amountCents:500}),row({id:'cancelled',status:'cancelado'})];
assert.deepEqual(paymentDisplayTotals(displayRows,onDate),{paidCents:601,settledCents:500,confirmedByDateCents:101,awaitingCents:200});
assert.equal(paymentRowState(displayRows[0],beforeMidnight),'pending');
assert.equal(paymentRowState(displayRows[0],onDate),'cleared');
assert.equal(paymentRowState(displayRows[1],onDate),'pending');
assert.equal(paymentRowState(displayRows[2],onDate),'cleared');
assert.equal(paymentRowState(displayRows[3],onDate),'canceled');
assert.equal(paymentSourceRowState([displayRows[0]],0,onDate),'cleared');
assert.equal(paymentSourceRowState([displayRows[0]],100,onDate),'pending');
assert.equal(paymentSourceRowState([displayRows[0],displayRows[1]],0,onDate),'pending');
assert.equal(paymentSourceRowState([],0,onDate),'pending');
assert.equal(displayRows[0].status,'programado');

// Provisionado permanece pendente mesmo depois do vencimento, inclusive se
// o nome da finalidade foi editado mas a origem oficial é uma restituição.
const provisioned=row({id:'provisioned',purpose:'Provisionado',amountCents:1000});
const linkedProvisioned=row({id:'linked',purpose:'Restituição',sourceId:'refund:2',amountCents:2000});
const manualProvisioned=row({id:'manual',purpose:'  VALOR PROVISIONADO ',amountCents:3000});
const afterDate=new Date('2026-12-20T12:00:00Z');
for(const entry of [provisioned,linkedProvisioned,manualProvisioned]){
 assert.equal(isPaymentConfirmedByDate(entry,onDate),false);
 assert.equal(isPaymentConfirmedByDate(entry,afterDate),false);
 assert.equal(paymentRowState(entry,afterDate),'pending');
 assert.equal(operationalPaymentStatus(entry,beforeMidnight),'Provisionado — pagamento programado');
 assert.equal(operationalPaymentStatus(entry,onDate),'Provisionado — aguardando baixa manual');
 assert.equal(operationalPaymentStatus(entry,afterDate),'Provisionado — baixa manual em atraso');
 assert.equal(paymentSourceRowState([entry],0,afterDate),'pending');
}
assert.deepEqual(paymentDisplayTotals([provisioned,linkedProvisioned,manualProvisioned,row()],afterDate),{paidCents:101,settledCents:0,confirmedByDateCents:101,awaitingCents:6000});
const confirmedProvisioned={...provisioned,status:'pago' as const,paidDate:'2026-12-15',proof:'recibo'};
assert.equal(validatePaymentEntry(confirmedProvisioned,[]),null);
assert.equal(paymentRowState(confirmedProvisioned,afterDate),'cleared');
assert.equal(operationalPaymentStatus(confirmedProvisioned,afterDate),'Pago');
assert.deepEqual(paymentDisplayTotals([confirmedProvisioned,linkedProvisioned],afterDate),{paidCents:1000,settledCents:1000,confirmedByDateCents:0,awaitingCents:2000});
assert.equal(paymentRowState({...provisioned,status:'cancelado'},afterDate),'canceled');

// A modalidade deve acompanhar a parcela no controle individual e na lista mista.
for(const entry of [provisioned,linkedProvisioned,manualProvisioned]){
 for(const category of ['Distrato Bilateral','Acordo Jurídico'] as const){
  assert.equal(isPaymentConfirmedByDate(entry,beforeMidnight,category),false);
  assert.equal(isPaymentConfirmedByDate(entry,afterDate,category),true);
  assert.equal(paymentRowState(entry,afterDate,category),'cleared');
  assert.equal(paymentSourceRowState([entry],0,afterDate,category),'cleared');
  assert.equal(operationalPaymentStatus(entry,afterDate,category),'Confirmado automaticamente por data');
  assert.equal(isPaymentConfirmedByDate({...entry,processNumber:''},afterDate,category),false);
  assert.equal(entry.status,'programado');assert.equal(entry.proof,'');assert.equal(entry.paidDate,'');
 }
 assert.equal(paymentRowState(entry,afterDate,'Distrato Unilateral'),'pending');
 assert.equal(isPaymentConfirmedByDate(entry,afterDate,'Distrato Unilateral'),false);
}
const mixedCategories=[{...provisioned,task:{category:'Distrato Unilateral' as const}},{...linkedProvisioned,task:{category:'Distrato Bilateral' as const}},{...manualProvisioned,task:{category:'Acordo Jurídico' as const}}];
assert.deepEqual(paymentDisplayTotals(mixedCategories,afterDate),{paidCents:5000,settledCents:0,confirmedByDateCents:5000,awaitingCents:1000});
assert.equal(paymentRowState(mixedCategories[0],afterDate),'pending');assert.equal(paymentRowState(mixedCategories[1],afterDate),'cleared');
assert.equal(paymentRowState(mixedCategories[2],afterDate),'cleared');
assert.equal(paymentRowState(confirmedProvisioned,afterDate,'Distrato Unilateral'),'cleared');
assert.equal(paymentRowState({...provisioned,status:'cancelado'},afterDate,'Distrato Bilateral'),'canceled');

import {manualClearanceAlertDays} from '../src/utils/paymentEntries';
const five=new Date('2026-12-05T12:00:00-03:00'),six=new Date('2026-12-04T12:00:00-03:00');
assert.equal(manualClearanceAlertDays(provisioned,six,'Distrato Unilateral'),undefined);
assert.equal(manualClearanceAlertDays(provisioned,five,'Distrato Unilateral'),5);
assert.equal(manualClearanceAlertDays(provisioned,onDate,'Distrato Unilateral'),0);
assert.equal(manualClearanceAlertDays(provisioned,afterDate,'Distrato Unilateral'),-10);
assert.equal(manualClearanceAlertDays(provisioned,five,'Distrato Bilateral'),undefined);
assert.equal(manualClearanceAlertDays(row(),five,'Distrato Unilateral'),undefined);
assert.equal(manualClearanceAlertDays(confirmedProvisioned,five,'Distrato Unilateral'),undefined);
assert.equal(manualClearanceAlertDays({...provisioned,status:'cancelado'},five,'Distrato Unilateral'),undefined);
assert.equal(manualClearanceAlertDays({...provisioned,plannedDate:'2027-01-10'},five,'Distrato Unilateral'),undefined);

import {manualProvisionedStatus} from '../src/utils/paymentEntries';
assert.equal(manualProvisionedStatus({...provisioned,plannedDate:''},onDate,'Distrato Unilateral')?.tone,'neutral');
assert.equal(operationalPaymentStatus({...provisioned,plannedDate:''},onDate),'Provisionado — aguardando programação');
assert.equal(manualProvisionedStatus(provisioned,beforeMidnight,'Distrato Unilateral')?.tone,'scheduled');
assert.equal(manualProvisionedStatus(provisioned,onDate,'Distrato Unilateral')?.tone,'due');
assert.equal(manualProvisionedStatus(provisioned,afterDate,'Distrato Unilateral')?.tone,'overdue');
assert.equal(manualProvisionedStatus({...provisioned,plannedDate:'2027-01-10'},afterDate,'Distrato Unilateral')?.tone,'scheduled');
assert.equal(manualProvisionedStatus(confirmedProvisioned,afterDate,'Distrato Unilateral'),undefined);
assert.equal(manualProvisionedStatus(provisioned,onDate,'Distrato Bilateral'),undefined);
assert.equal(paymentDisplayTotals([provisioned],onDate,'Distrato Unilateral').paidCents,0);
assert.equal(paymentDisplayTotals([provisioned],afterDate,'Distrato Unilateral').awaitingCents,1000);
