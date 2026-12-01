import assert from 'node:assert/strict';
import type {ProcessTask} from '../src/types';
import {parseAssistantTaskLookup,findAssistantTasks} from '../src/utils/assistantTaskLookup';
const task=(id:string,clientId:string,clientName:string,processNumber:string)=>({id,clientId,clientName,processNumber} as ProcessTask);
const items=[task('internal-a','74344','Cliente Exemplo','PROC-2026-0001'),task('internal-b','743440','Outro Cliente','PROC-2026-0002'),task('internal-c','74344','Cliente Exemplo','PROC-2026-0003')];
for(const q of ['onde se encontra o processo ID: 74344 - CLIENTE EXEMPLO - QD 05 - LT 17 - LAGUNA II (ITAGY)','Onde está o processo 74344?','Cadê o processo 74344?','Em qual etapa está o processo ID 74344?','ID: 74344','74344']){
 const lookup=parseAssistantTaskLookup(q);
 assert.deepEqual(lookup,{kind:'display',value:'74344'},q);
 assert.deepEqual(findAssistantTasks(items,lookup!).map(t=>t.id),['internal-a','internal-c'],q);
}
assert.deepEqual(findAssistantTasks(items,parseAssistantTaskLookup('Consultar PROC-2026-0001')!).map(t=>t.id),['internal-a']);
assert.deepEqual(findAssistantTasks(items,parseAssistantTaskLookup('Localizar Cliente Exemplo')!).map(t=>t.id),['internal-a','internal-c']);
assert.deepEqual(findAssistantTasks(items,parseAssistantTaskLookup('ID interno: internal-a')!).map(t=>t.id),['internal-a']);
assert.equal(parseAssistantTaskLookup('Aprove o processo ID 74344'),undefined);
assert.equal(parseAssistantTaskLookup('Abrir o primeiro'),undefined);
assert.equal(findAssistantTasks(items,parseAssistantTaskLookup('ID: 99999')!).length,0);
console.log('Consultas naturais, IDs exatos e ambiguidades validados.');
