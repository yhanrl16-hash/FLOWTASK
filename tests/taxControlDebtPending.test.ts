import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import type {ProcessTask,Stage} from '../src/types';
import {TAX_CONTROL_DEBT_PENDING_ID,taxControlDebtDetails,taxDebtRegistrationSignature,synchronizeTaxControlDebtPending} from '../src/utils/taxControlDebtPending';
const at='2026-12-10T12:00:00Z';
const stages=[{id:'review',name:'Conferência',order:1},{id:'stage-1',name:'Programação Financeira',order:2},{id:'later',name:'Pagamento',order:3},{id:'stage-12',name:'Cancelado',order:4}] as Stage[];
const task={id:'test',category:'Distrato Unilateral',currentStageId:'stage-1',currentAssignee:'Operador',pendings:[],adminCancellationData:{
 saleDate:'2024-01-10',calculationDate:'2026-06-29',iptuYearDivisor:360,iptuAdminRate:10,
 iptuRevenueItems:[{id:'a',costTypeId:'iptu',description:'IPTU',period:'2025',year:2025,amount:200},
 {id:'b',costTypeId:'iptu',description:'IPTU',period:'2026',year:2026,amount:1000},
 {id:'c',costTypeId:'lixo',description:'Taxa de lixo',period:'2026',year:2026,amount:100},
 {id:'d',costTypeId:'iptu-cost',description:'Custas de IPTU',period:'2026',year:2026,amount:30},
 {id:'e',costTypeId:'iptu',description:'IPTU',period:'2024',year:2024,amount:80}]
}} as unknown as ProcessTask;
const rows=taxControlDebtDetails(task);
assert.deepEqual(rows.map(row=>row.id),['a','b','c','e']);
assert.equal(rows.find(row=>row.id==='b')?.client,500);
assert.equal(rows.find(row=>row.id==='e')?.client,0);
assert.equal(rows.find(row=>row.id==='e')?.company,80);
assert.equal(rows.reduce((sum,row)=>sum+row.amount,0),1380);
const created=synchronizeTaxControlDebtPending(task,at,stages);
assert.equal(created.pendings.length,1);
assert.equal(created.pendings[0].id,TAX_CONTROL_DEBT_PENDING_ID);
assert.equal(synchronizeTaxControlDebtPending(created,at,stages).pendings.length,1);
assert.equal(synchronizeTaxControlDebtPending({...task,category:'Distrato Bilateral'},at,stages).pendings.length,1);
assert.equal(synchronizeTaxControlDebtPending({...task,category:'Acordo Jurídico'},at,stages).pendings.length,0);
assert.equal(synchronizeTaxControlDebtPending({...task,isArchived:true},at,stages).pendings.length,0);
assert.equal(synchronizeTaxControlDebtPending({...task,currentStageId:'stage-12'},at,stages).pendings.length,0);
const confirmed={...created,pendings:created.pendings.map(p=>({...p,status:'concluida' as const,completedAt:at,notes:'Registro confirmado',taxDebtRegistrationSignature:taxDebtRegistrationSignature(task)}))};
assert.equal(synchronizeTaxControlDebtPending(confirmed,at,stages).pendings[0].status,'concluida');
const changed={...confirmed,adminCancellationData:{...task.adminCancellationData!,iptuRevenueItems:task.adminCancellationData!.iptuRevenueItems!.map(r=>r.id==='b'?{...r,amount:1200}:r)}};
assert.equal(synchronizeTaxControlDebtPending(changed,at,stages).pendings[0].status,'pendente');
assert.equal(synchronizeTaxControlDebtPending({...changed,isArchived:true},at,stages).pendings[0].status,'concluida');
const noDebt={...created,adminCancellationData:{...task.adminCancellationData!,iptuRevenueItems:[]}};
assert.equal(synchronizeTaxControlDebtPending(noDebt,at,stages).pendings[0].status,'cancelada');
const legacy={...task,adminCancellationData:{...task.adminCancellationData!,iptuRevenueItems:[],iptuBaseValue:0,iptuPendingAmount:300,legacyIptuConfirmed:false}};
assert.equal(taxControlDebtDetails(legacy).length,0);
assert.equal(taxControlDebtDetails({...legacy,adminCancellationData:{...legacy.adminCancellationData,legacyIptuConfirmed:true}})[0].amount,300);
const onlyFee={...task,adminCancellationData:{...task.adminCancellationData!,iptuRevenueItems:task.adminCancellationData!.iptuRevenueItems!.filter(r=>r.id==='d')}};
assert.equal(taxControlDebtDetails(onlyFee).length,0);
assert.match(readFileSync('src/components/ProcessDetailModal.tsx','utf8'),/p.id===TAX_CONTROL_DEBT_PENDING_ID&&<TaxControlDebtDetails/);
assert.match(readFileSync('src/services/sharedProcesses.ts','utf8'),/let result=clean\(synchronizeTaxControlDebtPending/);
console.log('Controle de Tributos: débitos discriminados, confirmação, reavaliação e escopo administrativo.');
