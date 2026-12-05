import assert from 'node:assert/strict';
import type {ProcessTask,Stage} from '../src/types';
import {financeDispatchAmount,financeDispatchBuckets,assertFinanceDispatch,financeDispatchEligible} from '../src/utils/financeDispatch';
import {createFinanceDispatchPdf} from '../src/utils/financeDispatchReport';
const stages=[{id:'approved',name:'Processo Aprovado'},{id:'review',name:'Conferência'}] as Stage[];
const base={id:'one',processNumber:'PROC-001',clientName:'Cliente teste',enterprise:'A4',quadra:'01',lote:'02',category:'Distrato Unilateral',currentStageId:'approved',approvalEffectiveRegistration:{approvedAt:'2026-12-04T12:00:00Z'},adminCancellationData:{refundBaseAmount:125.55}} as unknown as ProcessTask;
const archive={id:'arc-1',batchId:'arc-batch',destination:'Arquivo Geral',notes:'',sentAt:'2026-12-04T15:00:00Z',effectiveSentAt:'2026-12-04T14:00:00Z',sentById:'u',sentBy:'Operador'} as const;
const ready={...base,remittances:[archive],paymentDate:'2027-02-03',paymentProcessNumber:'PG-TESTE'} as ProcessTask;
assert.equal(financeDispatchEligible(base,stages),false,'Aprovação isolada não libera Financeiro');
assert.equal(financeDispatchEligible({...ready,remittances:[]},stages),false,'Pagamento completo sem Arquivo não libera');
assert.equal(financeDispatchEligible({...ready,remittances:[{...archive,effectiveSentAt:undefined}]},stages),false,'Sem entrega efetiva');
assert.equal(financeDispatchEligible({...ready,paymentDate:''},stages),false,'Data ausente');
assert.equal(financeDispatchEligible({...ready,paymentProcessNumber:''},stages),false,'Número ausente');
assert.equal(financeDispatchEligible({...ready,paymentDate:'2027-02-30'},stages),false,'Data impossível');
assert.equal(financeDispatchEligible(ready,stages),true);
assert.throws(()=>assertFinanceDispatch({...ready,remittances:[]},stages,'batch2'),/Arquivo/);
assert.doesNotThrow(()=>assertFinanceDispatch({...ready,remittances:[]},stages,'batch2',true),'Envio conjunto atômico');
const positive=financeDispatchAmount(ready);
assert.ok(positive>0);
const zero={...ready,id:'zero',adminCancellationData:{refundBaseAmount:0}} as ProcessTask;
const sent={...ready,id:'sent',remittances:[{id:'r1',batchId:'batch1',destination:'Depto Financeiro',notes:'',sentAt:'2026-12-04T12:00:00Z',sentById:'u',sentBy:'Operador'}]} as ProcessTask;
assert.deepEqual(financeDispatchBuckets([ready,zero,sent],stages).pending.map(t=>t.id),['one']);
assert.deepEqual(financeDispatchBuckets([base,zero,sent],stages).sent.map(t=>t.id),['sent']);
assert.throws(()=>assertFinanceDispatch(zero,stages,'batch2'),/superior/);
assert.throws(()=>assertFinanceDispatch(sent,stages,'batch2'),/já encaminhado/);
assert.doesNotThrow(()=>assertFinanceDispatch(sent,stages,'batch1'));
assert.throws(()=>assertFinanceDispatch({...ready,processNumber:''},stages,'batch2'),/número/);
const incomplete={...ready,paymentEntries:[{id:'split-1',sourceId:'refund:1',parcel:'1',purpose:'Provisionado',amountCents:5000,status:'programado',plannedDate:'2027-02-03',processNumber:'PG-TESTE',paidDate:'',proof:''}]} as ProcessTask;
assert.equal(financeDispatchEligible(incomplete,stages),true,'Pagamento parcial cadastrado já permite a entrada');
assert.equal(financeDispatchAmount(incomplete),50,'Não somar o espelho do pagamento parcial');
assert.equal(financeDispatchEligible({...incomplete,paymentEntries:incomplete.paymentEntries!.map(row=>({...row,status:'cancelado'}))},stages),false,'Não ressuscitar pagamento cancelado pelo espelho');
const chargesOnly={...ready,id:'charges-only',adminCancellationData:undefined,
 distratoData:{paidPrincipalAmount:1000,totalPaidAmount:1000,retentionPercentage:50,calculatedRetentionAmount:500,outstandingIptuAmount:200,outstandingSaleCostsAmount:300,totalToReceive:0},
 paymentAllocations:{iptu:{paymentDate:'2027-02-03',paymentProcessNumber:'PG-IPTU'},costs:{paymentDate:'2027-02-04',paymentProcessNumber:'PG-CUSTAS'}}
} as unknown as ProcessTask;
assert.equal(financeDispatchAmount(chargesOnly),500,'IPTU e custas positivos mesmo sem restituição');
assert.equal(financeDispatchEligible(chargesOnly,stages),true);
const someCharges={...chargesOnly,paymentAllocations:{...chargesOnly.paymentAllocations,costs:{paymentDate:'',paymentProcessNumber:'PG-CUSTAS'}}};
assert.equal(financeDispatchEligible(someCharges,stages),true,'IPTU cadastrado já qualifica, mesmo com custas pendentes');
assert.equal(financeDispatchAmount(someCharges),200,'Somente valor registrado entra no total');
const legacy={...ready,id:'legacy',approvalEffectiveRegistration:undefined,currentStageId:'review'} as ProcessTask;
assert.equal(financeDispatchEligible(legacy,stages),true,'Entrega confirmada ao Arquivo não depende de marcador de aprovação legado');
const manual={...ready,id:'manual',adminCancellationData:undefined,paymentDate:'',paymentProcessNumber:'',
 paymentEntries:[{id:'m1',sourceId:'old-source',parcel:'1',purpose:'IPTU',amountCents:12555,plannedDate:'2027-02-03',processNumber:'PG-123',status:'programado',paidDate:'',proof:'',updatedAt:'',updatedBy:''}]
} as ProcessTask;
assert.equal(financeDispatchEligible(manual,stages),true,'Pagamento registrado com origem antiga continua válido');
assert.equal(financeDispatchAmount(manual),125.55);
assert.equal(financeDispatchEligible({...manual,remittances:[]},stages),false);
assert.equal(financeDispatchEligible({...manual,paymentEntries:manual.paymentEntries!.map(row=>({...row,processNumber:''}))},stages),false);
assert.equal(financeDispatchEligible({...manual,paymentEntries:manual.paymentEntries!.map(row=>({...row,plannedDate:''}))},stages),false);
assert.equal(financeDispatchAmount({...manual,paymentEntries:[...manual.paymentEntries!,...manual.paymentEntries!]}),125.55);
const pdf=createFinanceDispatchPdf([ready,zero,sent],stages,{issuedAt:new Date('2026-12-04T12:00:00Z')}).output();
assert.ok(pdf.includes('FIX URBANISMO'));
assert.ok(pdf.includes('PROC-001'));
assert.ok(pdf.includes('Total de processos: 1'));
assert.throws(()=>createFinanceDispatchPdf([zero],stages),/Não há processos/);
console.log('Financeiro: elegibilidade, duplicidade e emissão institucional.');
