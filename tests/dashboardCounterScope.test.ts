import assert from 'node:assert/strict';
import {test} from 'node:test';
import {dashboardCounterScope,isDashboardEventInRange} from '../src/utils/dashboardCounterScope.ts';
import {dashboardApprovalForwardings} from '../src/utils/dashboardApprovalForwardings.ts';
import type {ProcessTask} from '../src/types/index.ts';
const now=new Date('2026-12-22T15:00:00Z');
const range={kind:'range',startDay:'2026-12-22',endDay:'2026-12-22',startMs:Date.parse('2026-12-22T03:00:00Z'),endExclusiveMs:Date.parse('2026-12-23T03:00:00Z')} as const;
const task=(id:string,openedAt:string,extra:Partial<ProcessTask>={})=>({id,openedAt,currentStageId:'active',...extra} as ProcessTask);
const active=(t:ProcessTask)=>!t.isArchived&&t.currentStageId==='active';
const ids=(ts:ProcessTask[])=>ts.map(t=>t.id);
test('cadastros no período e estoque atual são independentes',()=>{
 const rows=[task('old-active','2026-11-01T10:00:00Z'),task('new','2026-12-22T03:00:00Z'),task('closed-old','2026-11-01T10:00:00Z',{currentStageId:'closed'}),task('future','2026-12-23T03:00:00Z')];
 const result=dashboardCounterScope(rows,range,now,active);
 assert.deepEqual(ids(result.registered),['new']);
 assert.deepEqual(ids(result.stock),['old-active','new']);
});
test('conclusão, aprovação, encaminhamento e movimentação incluem processos antigos',()=>{
 const opened='2026-10-01T10:00:00Z',stamp='2026-12-22T10:00:00Z';
 const rows=[task('completed',opened,{currentStageId:'closed',completionRegistration:{registeredAt:stamp} as ProcessTask['completionRegistration']}),task('approved',opened,{currentStageId:'closed',approvalEffectiveRegistration:{approvedAt:stamp} as ProcessTask['approvalEffectiveRegistration']}),task('forwarded',opened,{currentStageId:'closed',approvalForwardedAt:stamp}),task('moved',opened,{currentStageId:'closed',history:[{timestamp:stamp}] as ProcessTask['history']})];
 assert.deepEqual(ids(dashboardCounterScope(rows,range,now,active).stock),ids(rows));
 assert.equal(dashboardCounterScope(rows,range,now,active).registered.length,0);
});
test('eventos fora do intervalo, futuros e sem data não contam como cadastro',()=>{
 for(const v of ['',undefined,'invalid','2026-12-22T02:59:59.999Z','2026-12-22T15:00:00.001Z','2026-12-23T03:00:00Z'])assert.equal(isDashboardEventInRange(v,range,now),false);
 assert.equal(isDashboardEventInRange('2026-12-22T03:00:00Z',range,now),true);
});
test('ativo sem data permanece visível, arquivado antigo não',()=>{
 const rows=[task('undated',''),task('archived','2026-01-01T10:00:00Z',{isArchived:true})];
 const result=dashboardCounterScope(rows,range,now,active);
 assert.deepEqual(ids(result.stock),['undated']);assert.equal(result.undatedActive,1);
});
test('seleção integral mantém a base original; recorte não altera registros',()=>{
 const rows=[task('old','2025-01-01T10:00:00Z'),task('new','2026-12-22T10:00:00Z')];
 const before=JSON.stringify(rows);
 const all=dashboardCounterScope(rows,{kind:'all'},now,active);
 assert.equal(all.registered,rows);assert.equal(all.stock,rows);
 dashboardCounterScope(rows,range,now,active);assert.equal(JSON.stringify(rows),before);
});
test('recorte não duplica IDs e não projeta estoque no futuro',()=>{
 const row=task('same','2026-12-22T10:00:00Z');
 assert.equal(dashboardCounterScope([row,row],range,now,active).registered.length,1);
 const future={...range,startMs:Date.parse('2026-12-23T03:00:00Z'),endExclusiveMs:Date.parse('2026-12-24T03:00:00Z')};
 assert.equal(dashboardCounterScope([row],future,now,active).stock.length,0);
});

test('encaminhamentos respeitam data efetiva, última ocorrência por ID e o intervalo',()=>{
 const opened='2026-10-01T10:00:00Z';
 const rows=[
  task('ok',opened,{approvalForwardedAt:'2026-12-22T03:00:00Z'}),
  task('ok',opened,{approvalForwardedAt:'2026-12-22T10:00:00Z'}),
  task('old',opened,{approvalForwardedAt:'2026-12-21T18:00:00Z'}),
  task('future',opened,{approvalForwardedAt:'2026-12-22T18:00:00Z'}),
  task('invalid',opened,{approvalForwardedAt:'2026-12-22'}),
 ];
 const result=dashboardApprovalForwardings(rows,now,'2026-12',range);
 assert.deepEqual(ids(result.periodTasks),['ok']);
 assert.equal(result.today.count,1);
 assert.equal(result.days.find(day=>day.day==='2026-12-21')?.count,0);
 assert.equal(dashboardApprovalForwardings(rows,now,'2026-12').periodTasks.length,2);
});
