import assert from 'node:assert/strict';
import {summarizePaymentEntries,validatePaymentEntry,validPaymentDay} from '../src/utils/paymentEntries';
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
