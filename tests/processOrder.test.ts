import assert from 'node:assert/strict';
import {orderProcesses} from '../src/utils/processOrder';
import type {ProcessTask,Stage} from '../src/types';
const row=(id:string,taskName:string,processNumber:string,openedAt:string,priority:string)=>({id,taskName,processNumber,openedAt,priority} as ProcessTask);
const tasks=[row('a','Álvaro 10','PROC-2026-10','2026-02-01','normal'),row('b','alvaro 2','PROC-2026-2','2026-01-01','urgente'),row('c','Zélia','PROC-2026-30','invalid','alta')];
const ids=(order:Parameters<typeof orderProcesses>[1])=>orderProcesses(tasks,order).map(t=>t.id);
assert.deepEqual(ids('original'),['a','b','c']);
assert.deepEqual(ids('newest'),['a','b','c']);
assert.deepEqual(ids('oldest'),['b','a','c']);
assert.deepEqual(ids('name_asc'),['b','a','c']);
assert.deepEqual(ids('name_desc'),['c','a','b']);
assert.deepEqual(ids('number_asc'),['b','a','c']);
assert.deepEqual(ids('number_desc'),['c','a','b']);
assert.deepEqual(ids('priority'),['b','c','a']);
assert.deepEqual(tasks.map(t=>t.id),['a','b','c'],'Ordering must not mutate shared source');
assert.deepEqual(orderProcesses([], 'newest'),[]);
const equal=[row('1','Mesmo','1','2026-01-01','normal'),row('2','Mesmo','2','2026-01-01','normal')];
assert.deepEqual(orderProcesses(equal,'newest').map(t=>t.id),['1','2'],'Ties retain original order');
const stages=[{id:'review',name:'Conferência',order:1}] as Stage[];
const now=new Date('2026-11-20T20:00:00Z');
const delays=tasks.map((task,index)=>({
 ...task,
 currentStageId:'review',
 currentStageStartedAt:index===1?'2026-11-09T12:00:00Z':'2026-11-11T12:00:00Z',
}));
assert.deepEqual(orderProcesses(delays,'delay_desc',stages,now).map(task=>task.id),['b','a','c']);
assert.deepEqual(orderProcesses(delays,'delay_asc',stages,now).map(task=>task.id),['a','c','b']);
assert.deepEqual(delays.map(task=>task.id),['a','b','c']);
console.log('Ordenação: datas, nomes com acentos, números naturais, prioridades, estabilidade e dados preservados OK.');
