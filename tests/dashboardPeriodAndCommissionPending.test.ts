import assert from 'node:assert/strict';
import type {ProcessTask} from '../src/types';
import {resolveDashboardPeriod,isInDashboardRange,dashboardPeriodTrend} from '../src/utils/dashboardPeriod';
import {ensurePostApprovalPendings,ensureCommissionSalePending,COMMISSION_SALE_PENDING_ID} from '../src/utils/postApprovalRequirements';
import {dashboardFinancialTotals} from '../src/utils/dashboardFinancialMetrics';

const now=new Date(2026,11,22,10); // terça-feira
const days=(id:Parameters<typeof resolveDashboardPeriod>[0],from='',to='')=>{const r=resolveDashboardPeriod(id,now,from,to).range!;return [new Date(r.start).toLocaleDateString('pt-BR'),new Date(r.end-1).toLocaleDateString('pt-BR')];};
assert.equal(resolveDashboardPeriod('all',now).range,null);
assert.deepEqual(days('today'),['22/12/2026','22/12/2026']);
assert.deepEqual(days('yesterday'),['21/12/2026','21/12/2026']);
assert.deepEqual(days('week'),['21/12/2026','22/12/2026']);
assert.deepEqual(days('lastWeek'),['14/12/2026','20/12/2026']);
assert.deepEqual(days('month'),['01/12/2026','22/12/2026']);
assert.deepEqual(days('lastMonth'),['01/11/2026','30/11/2026']);
assert.deepEqual(days('last30'),['23/11/2026','22/12/2026']);
assert.deepEqual(days('last90'),['24/09/2026','22/12/2026']);
assert.deepEqual(days('year'),['01/01/2026','22/12/2026']);
assert.deepEqual(days('custom','2026-02-01','2026-02-28'),['01/02/2026','28/02/2026']);
assert.equal(resolveDashboardPeriod('custom',now,'2026-03-02','2026-03-01').valid,false);
const range=resolveDashboardPeriod('month',now).range;
assert.equal(isInDashboardRange(undefined,range),false);
assert.equal(isInDashboardRange(undefined,null),true);
assert.equal(dashboardPeriodTrend([{openedAt:'2026-12-10T12:00:00Z'} as ProcessTask],range,now).reduce((a,r)=>a+r.entries,0),1);

const paid={id:'p',parcel:'1',purpose:'Teste',amountCents:100,plannedDate:'2026-12-01',processNumber:'1',status:'programado' as const,paidDate:'',proof:'',updatedAt:'',updatedBy:''};
const owner={id:'o',category:'Distrato Unilateral',paymentEntries:[paid]} as unknown as ProcessTask;
assert.equal(dashboardFinancialTotals([],{tasks:[owner],include:()=>false}).planned.samples,0);

const task={id:'c',category:'Distrato Bilateral',currentStageId:'x',currentAssignee:'Equipe',approvals:[],pendings:[],comments:[],history:[]} as unknown as ProcessTask;
const approved={...task,approvals:[{id:'a',deciderName:'x',decision:'aprovado',justification:'',decidedAt:'2026-12-22T15:00:00Z',stageName:'Aprovação'}]} as ProcessTask;
const count=(t:ProcessTask)=>(t.pendings||[]).filter(p=>p.id===COMMISSION_SALE_PENDING_ID).length;
for(const category of ['Distrato Unilateral','Distrato Bilateral','Acordo Jurídico'] as const)assert.equal(count(ensurePostApprovalPendings({...approved,category},now.toISOString())),1,category);
const once=ensureCommissionSalePending(approved,now.toISOString());
assert.equal(count(ensureCommissionSalePending(once,now.toISOString())),1,'sem duplicidade');
const done={...once,pendings:once.pendings.map(p=>({...p,status:'concluida' as const,completedAt:now.toISOString()}))};
assert.equal(ensureCommissionSalePending(done,now.toISOString()),done,'concluída não é recriada');
assert.equal(count(ensureCommissionSalePending(task,now.toISOString())),0,'sem aprovação');
assert.equal(count(ensureCommissionSalePending({...approved,approvals:[{...approved.approvals[0],decidedAt:'2026-12-01T12:00:00Z'}]},now.toISOString())),0,'sem retroatividade');
console.log('Períodos da Dashboard e pendência da comissão.');
