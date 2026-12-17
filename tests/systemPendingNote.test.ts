import assert from 'node:assert/strict';
import type {ProcessTask,PendingItem} from '../src/types';
import {INITIAL_STAGES} from '../src/data/mockData';
import {exportCompletenessPendings} from '../src/utils/exportCompletenessPendings';
import {buildSystemPendingNote} from '../src/utils/systemPendingNote';
const pending=(id:string,status:PendingItem['status'],description:string,notes?:string):PendingItem=>({id,status,description,notes,assignee:'Equipe',createdAt:'2026-12-10T12:00:00Z',deadline:''});
const task=(id:string,items:PendingItem[],extras:Partial<ProcessTask>={}):ProcessTask=>({
 id,processNumber:'PROC-'+id,clientId:'CLIENTE-'+id,category:'Distrato Bilateral',currentStageId:'stage-2',
 archiveMedium:'fisico',pendings:items,comments:[],approvals:[],history:[],documents:[],customFields:{},...extras
} as ProcessTask);
const active=task('1',[pending('a','pendente','Anexar extrato','Falta extrato de 2026'),pending('b','em_andamento','Conferir cadastro'),pending('c','concluida','Item concluído'),pending('d','cancelada','Item dispensado')]);
const note=buildSystemPendingNote([active,active,task('2',[pending('e','pendente','Arquivado')],{isArchived:true}),task('3',[pending('f','pendente','Cancelado')],{currentStageId:'stage-12'})],INITIAL_STAGES);
assert.equal(note.count,2,'Auditoria não cobra campos de processo cancelado');
assert.equal(note.pendingCount,2+[active,task('2',[],{isArchived:true}),task('3',[],{currentStageId:'stage-12'})].reduce((sum,t)=>sum+exportCompletenessPendings(t,INITIAL_STAGES).length,0));
assert.equal(note.systemGenerated,true);
assert.match(note.content,/PROC-1/);
assert.match(note.content,/ID do cliente: CLIENTE-1/);
assert.match(note.content,/Anexar extrato/);
assert.match(note.content,/Falta extrato de 2026/);
assert.match(note.content,/Conferir cadastro/);
assert.match(note.content,/ID da tarefa: 1/);
assert.doesNotMatch(note.content,/Item concluído|Item dispensado|• Arquivado|• Cancelado/);
const resolved=buildSystemPendingNote([{...active,pendings:active.pendings.map(p=>({...p,status:'concluida' as const}))}],INITIAL_STAGES);
assert.equal(resolved.count,1);
assert.equal(resolved.pendingCount,exportCompletenessPendings(active,INITIAL_STAGES).length);
assert.doesNotMatch(resolved.content,/Anexar extrato|Conferir cadastro/);
assert.match(resolved.content,/Exportação — preencher USR\. CADASTRO/);
assert.equal(active.pendings[0].status,'pendente','projeção não grava nem altera o processo');
