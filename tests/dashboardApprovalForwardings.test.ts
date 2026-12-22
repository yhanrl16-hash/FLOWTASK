import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import type {ProcessTask} from '../src/types';
import {dashboardApprovalForwardings} from '../src/utils/dashboardApprovalForwardings';
const task=(id:string,approvalForwardedAt?:string,extra:Partial<ProcessTask>={}):ProcessTask=>({id,approvalForwardedAt,currentStageId:'stage-5',category:'Distrato Unilateral',...extra} as ProcessTask);
const now=new Date('2026-12-21T19:00:00.000Z');
test('encaminhamentos pelo registro real, inclusive processos que avançaram',()=>{
 const rows=[task('a','2026-12-21T13:00:00.000Z'),task('b','2026-12-21T14:00:00.000Z',{currentStageId:'stage-9'}),task('c','2026-12-20T13:00:00.000Z',{isArchived:true}),task('pendente'),task('aprovado',undefined,{approvalEffectiveRegistration:{approvedAt:'2026-12-21T13:00:00.000Z',registeredAt:'2026-12-21T13:00:00.000Z',registeredBy:'Teste',registeredById:'test'}})];
 const result=dashboardApprovalForwardings(rows,now);
 assert.equal(result.today.count,2);
 assert.deepEqual(result.today.tasks.map(t=>t.id),['a','b']);
 assert.equal(result.days.find(d=>d.day==='2026-12-20')?.count,1);
 assert.equal(result.days.find(d=>d.day==='2026-12-19')?.count,0);
 assert.equal(result.days.length,21);
 assert.equal(result.source,'approvalForwardedAt');
});
test('fuso de Brasília no limite da meia-noite e exclusão de datas futuras',()=>{
 const result=dashboardApprovalForwardings([
  task('yesterday','2026-12-21T02:59:59.000Z'),task('today','2026-12-21T03:00:00.000Z'),
  task('future','2026-12-21T19:01:00.000Z'),task('invalid','2026-02-30T12:00:00.000Z'),task('date-only','2026-12-21')
 ],now);
 assert.equal(result.today.count,1);
 assert.equal(result.days.find(d=>d.day==='2026-12-20')?.count,1);
 assert.equal(result.days.reduce((sum,d)=>sum+d.count,0),2);
});
test('deduplica ID, com uma única data efetiva, sem modificar os dados',()=>{
 const rows=[task('a','2026-12-20T15:00:00.000Z'),task('a','2026-12-21T10:00:00.000Z'),task('a','2026-12-21T10:00:00.000Z')];
 const before=JSON.stringify(rows),result=dashboardApprovalForwardings(rows,now);
 assert.equal(result.today.count,1);assert.equal(result.days.reduce((sum,d)=>sum+d.count,0),1);assert.equal(JSON.stringify(rows),before);
});
test('mês histórico completo, bissexto, mês atual e mês futuro inválido',()=>{
 const rows=[task('historico','2024-02-29T16:00:00.000Z'),task('hoje','2026-12-21T14:00:00.000Z')];
 const old=dashboardApprovalForwardings(rows,now,'2024-02');
 assert.equal(old.days.length,29);assert.equal(old.days.at(-1)?.count,1);assert.equal(old.today.count,1);
 assert.equal(dashboardApprovalForwardings(rows,now,'2026-02').days.length,28);
 assert.equal(dashboardApprovalForwardings(rows,now,'2027-01').month,'2026-12');
 assert.equal(dashboardApprovalForwardings(rows,now,'2026-13').month,'2026-12');
});
test('a data de hoje usa o calendário de Brasília mesmo quando o UTC já mudou de dia',()=>{
 const result=dashboardApprovalForwardings([task('a','2026-12-22T01:00:00.000Z')],new Date('2026-12-22T02:00:00.000Z'));
 assert.equal(result.today.day,'2026-12-21');assert.equal(result.today.count,1);
});
test('visão geral usa o recorte confirmado, permite selecionar mês/dia e registra auditoria',()=>{
 const source=readFileSync('src/components/OperationsCenter.tsx','utf8');
  // Filtro de período (22/12/2026): o recorte por categoria é o mesmo; com período, filtra pela data do encaminhamento.
 assert.match(source,/dataReady\?dashboardApprovalForwardings\(range\?categoryTasks\.filter\(t=>isInDashboardRange\(t\.approvalForwardedAt,range\)\):categoryTasks,now,/);
 assert.equal(source.split('data-dashboard-window="ops-approval-forwardings"').length-1,1);
 assert.match(source,/aria-label="Mês dos encaminhamentos para aprovação"/);
 assert.match(source,/forwarded\.days\.map\(day=>/);
 assert.match(source,/day\.tasks,'Último encaminhamento registrado por processo\.'/);
 assert.match(source,/approvalForwardings:forwarded\?\{source:forwarded\.source/);
});
