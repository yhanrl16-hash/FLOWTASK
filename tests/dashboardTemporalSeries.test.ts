import assert from 'node:assert/strict';
import {test} from 'node:test';
import {dashboardEventSeries,dashboardGlobalTrend,dashboardMovementSeries,dashboardForwardingSeries,dashboardMonthRange,intersectDashboardRanges,dashboardDetailRange} from '../src/utils/dashboardTemporalSeries.ts';
import {resolveDashboardPeriod} from '../src/utils/dashboardPeriodRange.ts';
import type {ProcessTask} from '../src/types/index.ts';
const now=new Date('2026-12-22T15:00:00Z');
const day=resolveDashboardPeriod('today',now);
const task=(id:string,openedAt:string,extra:Partial<ProcessTask>={})=>({id,openedAt,...extra} as ProcessTask);
test('entrada e conclusão usam eventos independentes e limites de Brasília',()=>{
 const rows=[task('old','2026-10-01T00:00:00Z',{completionRegistration:{registeredAt:'2026-12-22T03:00:00Z'} as ProcessTask['completionRegistration']}),task('new','2026-12-22T03:00:00Z'),task('outside','2026-12-22T02:59:59.999Z'),task('future','2026-12-22T15:00:00.001Z')];
 const trend=dashboardGlobalTrend(rows,day,now);
 assert.equal(trend.events.length,2);assert.equal(trend.buckets[0].entries,1);assert.equal(trend.buckets[0].completed,1);
 assert.deepEqual(new Set(trend.events.map(e=>e.task.id)),new Set(['old','new']));
});
test('período integral agrupa anos sem truncar registros antigos',()=>{
 const rows=[task('first','2001-01-01T03:00:00Z'),task('last','2026-12-22T10:00:00Z')];
 const trend=dashboardGlobalTrend(rows,{kind:'all'},now);
 assert.equal(trend.buckets.reduce((n,b)=>n+b.entries,0),2);assert.equal(trend.events.length,2);
 assert.ok(trend.buckets.length<=110);
});
test('meses locais nunca ampliam intervalo global',()=>{
 const intersection=intersectDashboardRanges(day,dashboardMonthRange('2026-12',now));
 assert.deepEqual(intersection,day);
 assert.equal(intersectDashboardRanges(day,dashboardMonthRange('2026-11',now)).kind,'invalid');
});
test('90 dias agrupam semanalmente, sem lacunas e com total íntegro',()=>{
 const range=resolveDashboardPeriod('last90',now);
 const events=[{date:Date.parse('2026-09-24T03:00:00Z'),value:'first'},{date:now.getTime(),value:'last'}];
 const result=dashboardEventSeries(events,range,now);
 assert.ok(result.length>=12&&result.length<=15);assert.equal(result.flatMap(r=>r.events).length,2);
 for(let i=1;i<result.length;i++)assert.equal(result[i-1].end,result[i].start);
});
test('movimentações e encaminhamentos usam as mesmas linhas que o detalhe',()=>{
 const row=task('one','2026-10-01T00:00:00Z',{approvalForwardedAt:'2026-12-22T03:00:00Z',history:[{timestamp:'2026-12-22T02:59:59Z'},{timestamp:'2026-12-22T03:00:00Z'}] as ProcessTask['history']});
 const movements=dashboardMovementSeries([row],day,now),forwarded=dashboardForwardingSeries([row],day,now);
 assert.equal(movements[0].count,1);assert.equal(movements[0].events[0].task.id,'one');
 assert.equal(forwarded[0].count,1);assert.equal(forwarded[0].events[0].id,'one');
});
test('datas futuras e seleção vazia não criam eventos fictícios',()=>{
 assert.deepEqual(dashboardGlobalTrend([],{kind:'all'},now).buckets,[]);
 assert.deepEqual(dashboardEventSeries([{date:NaN,value:1}],{kind:'all'},now),[]);
 assert.equal(dashboardGlobalTrend([task('one','2026-12-22T10:00:00Z'),task('one','2026-12-22T10:00:00Z')],day,now).events.length,1);
});

test('detalhe global e filtros locais jamais ampliam o gráfico',()=>{
 const filter={mode:'global',month:'2026-11',year:'2026',from:'2026-12-01',to:'2026-12-31'};
 assert.deepEqual(dashboardDetailRange(day,filter,now),day);
 assert.equal(dashboardDetailRange(day,{...filter,mode:'customMonth'},now).kind,'invalid');
 assert.deepEqual(dashboardDetailRange(day,{...filter,mode:'range'},now),day);
});
