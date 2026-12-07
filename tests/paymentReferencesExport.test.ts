import assert from 'node:assert/strict';
import type {ProcessTask} from '../src/types';
import {exportedPaymentReferences} from '../src/utils/exportedPaymentReferences';
import {generateTasksCSV,importProcessCsv,SHEETS_COLUMNS,taskToRow} from '../src/services/googleSheets';
const task={id:'synthetic',processNumber:'000123',taskName:'Teste',priority:'media',currentStageId:'stage-1',currentStageStartedAt:'2026-12-07T10:00:00Z',openedAt:'2026-12-07T10:00:00Z',history:[],category:'Distrato Bilateral',paymentEntries:[{id:'a',sourceId:'refund:1',processNumber:'0005473',status:'programado'},{id:'b',sourceId:'refund:2',processNumber:'0005473',status:'pago'},{id:'c',sourceId:'costs',processNumber:'999',status:'cancelado'}],paymentAllocations:{costs:{paymentProcessNumber:'999',paymentDate:''},iptu:{paymentProcessNumber:'00234',paymentDate:''}},paymentProcessNumber:'obsolete'} as unknown as ProcessTask;
assert.equal(exportedPaymentReferences(task),'0005473 / 00234');
const headerIndex=SHEETS_COLUMNS.indexOf('Processos de PGTO');
assert.equal(taskToRow(task,[])[headerIndex],'0005473 / 00234');
assert.equal(taskToRow(task,[])[0],'000123');
const csv=generateTasksCSV([task],[]);
assert.deepEqual(importProcessCsv(csv,[],'Teste'),[task]);
// Backups created before this change start their JSON at Z (index 25).
const quote=(v:unknown)=>'"'+String(v??'').replace(/"/g,'""')+'"';
const legacy=[ [...SHEETS_COLUMNS.slice(0,25),'Dados completos JSON (parte 1)'],[...taskToRow(task,[]).slice(0,25),JSON.stringify(task)] ].map(row=>row.map(quote).join(',')).join('\n');
assert.deepEqual(importProcessCsv(legacy,[],'Teste'),[task]);
assert.equal(exportedPaymentReferences({...task,paymentEntries:[{id:'x',sourceId:'refund:1',processNumber:'0001',status:'cancelado'}] as ProcessTask['paymentEntries'],paymentAllocations:{},paymentProcessNumber:'0001'}),'');
console.log('Visible payment references and backward-compatible complete JSON backup.');
