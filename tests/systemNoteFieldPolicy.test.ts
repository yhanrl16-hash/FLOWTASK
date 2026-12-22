import assert from 'node:assert/strict';
import {test} from 'node:test';
import type {ProcessTask} from '../src/types';
import {systemNoteShowsFolderPath,systemNoteRegistrationLine} from '../src/utils/systemNoteFieldPolicy';
const task={customFields:{'USR. CADASTRO':'Pessoa sintética','CAMINHO':'Pasta sintética'},currentAssignee:'Responsável distinto'} as unknown as ProcessTask;
test('somente pendentes de envio mostram caminho',()=>{
 assert.deepEqual(['ready','sent','correction','pendings'].map(k=>systemNoteShowsFolderPath(k as Parameters<typeof systemNoteShowsFolderPath>[0])),[true,false,false,false]);
});
test('somente correção mostra usuário de cadastro original',()=>{
 assert.equal(systemNoteRegistrationLine('correction',task),'USUÁRIO DE CADASTRO: Pessoa sintética');
 for(const kind of ['ready','sent','pendings'] as const)assert.equal(systemNoteRegistrationLine(kind,task),'');
 assert.equal(systemNoteRegistrationLine('correction',{...task,customFields:{}}),'USUÁRIO DE CADASTRO: Não informado');
});
