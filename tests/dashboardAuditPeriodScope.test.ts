import assert from 'node:assert/strict';
import {test} from 'node:test';
import type {ProcessTask} from '../src/types';
import {dashboardAuditPeriodScope} from '../src/utils/dashboardAuditPeriodScope';
import {resolveDashboardPeriod} from '../src/utils/dashboardPeriodRange';
const now=new Date('2026-12-22T15:00:00Z');
const range=resolveDashboardPeriod('today',now);
const row=(id:string,openedAt:string,extra:Partial<ProcessTask>={})=>({id,category:'Distrato Bilateral',openedAt,currentStageId:'active',...extra} as ProcessTask);
const active=(t:ProcessTask)=>t.currentStageId==='active';
test('auditoria separa cadastro, estoque e base financeira por referências originais',()=>{
 const old=row('old','2026-11-20T12:00:00Z'),fresh=row('new','2026-12-22T04:00:00Z'),other=row('other','2026-12-22T04:00:00Z',{category:'Acordo Jurídico'}),closed=row('closed','2026-11-20T12:00:00Z',{currentStageId:'closed'});
 const result=dashboardAuditPeriodScope([old,other,fresh,closed],'Distrato Bilateral',range,now,active);
 assert.deepEqual(result.indexed.map(r=>r.row),[1,3,4]);
 assert.deepEqual(result.counter.registered,[fresh]);
 assert.deepEqual(result.counter.stock,[old,fresh]);
 assert.deepEqual(result.chart.flatMap(b=>b.entryRows),[3]);
 assert.equal(result.scope.length,3);
});
test('gráfico deduplica IDs e mantém fonte da primeira ocorrência',()=>{
 const open=row('same','2026-12-22T04:00:00Z');
 const result=dashboardAuditPeriodScope([open,open],'all',range,now,active);
 assert.equal(result.chart[0].entries,1);
 assert.deepEqual(result.chart[0].entryRows,[1]);
 assert.deepEqual([...result.registered],[1]);
});
test('mapa usa o período e os filtros locais, sem expor nomes dos usuários',()=>{
 const history=[{timestamp:'2026-12-22T04:00:00Z',newStageName:'Conferência',user:'Pessoa A'},{timestamp:'2026-12-22T04:30:00Z',newStageName:'Aprovação',user:'Pessoa B'},{timestamp:'2026-12-21T04:00:00Z',newStageName:'Conferência',user:'Pessoa A'}] as ProcessTask['history'];
 const result=dashboardAuditPeriodScope([row('a','2026-12-22T04:00:00Z',{history})],'all',range,now,active,{range,stage:'Conferência',user:'Pessoa A'});
 assert.equal(result.heatmap[0].count,1);
 assert.ok(!JSON.stringify(result.heatmap).includes('Pessoa A'));
});
test('intervalo inválido não gera registros nem buckets',()=>{
 const result=dashboardAuditPeriodScope([row('a','2026-12-22T04:00:00Z')],'all',{kind:'invalid',reason:'invalid-period'},now,active);
 assert.equal(result.counter.stock.length,0);assert.equal(result.chart.length,0);assert.equal(result.heatmap.length,0);
});
