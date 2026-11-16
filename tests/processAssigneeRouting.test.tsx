import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import React from 'react';
import {renderToStaticMarkup} from 'react-dom/server';
import {ProcessAssigneeSettings} from '../src/components/ProcessAssigneeSettings';
import {PROCESS_ASSIGNEE_CATEGORIES,selectConfiguredAssignee,applyProcessAssigneeRule,validateProcessAssigneeRules} from '../src/utils/processAssigneeRouting';
import type {ProcessTask} from '../src/types';
import type {AccountProfile} from '../src/services/accessPolicy';

const users=[
 {id:'uid-a',name:'Financeiro',department:'Tesouraria',active:true,role:'Responsável'},
 {id:'uid-b',name:'Conferência',department:'Operações',active:true,role:'Aprovador'},
 {id:'uid-expired',name:'Inativo',department:'Financeiro',active:false,role:'Responsável'},
] as AccountProfile[];
const rules={'Distrato Unilateral':'uid-a','Acordo Jurídico':'uid-b'};
assert.deepEqual(PROCESS_ASSIGNEE_CATEGORIES,['Distrato Unilateral','Distrato Bilateral','Acordo Jurídico']);
assert.equal(selectConfiguredAssignee('Distrato Unilateral',rules,users)?.id,'uid-a');
assert.equal(selectConfiguredAssignee('Distrato Bilateral',rules,users),null);
assert.equal(selectConfiguredAssignee('Distrato Unilateral',{'Distrato Unilateral':'uid-expired'},users),null);
assert.equal(validateProcessAssigneeRules(rules,users),null);
assert.match(validateProcessAssigneeRules({'Acordo Jurídico':'uid-expired'},users)||'',/conta ativa/);
assert.match(validateProcessAssigneeRules({'categoria falsa':'uid-a'} as any,users)||'',/Tipo de processo inválido/);

const task={id:'process-1',category:'Distrato Unilateral',currentAssignee:'Anterior',department:'Comercial',
 assignedAt:'2026-10-20T00:00:00Z',previousAssignee:'Outra pessoa'} as ProcessTask;
const updated=applyProcessAssigneeRule(task,rules,users,'2026-11-04T00:00:00Z');
assert.equal(updated.currentAssignee,'Financeiro');
assert.equal(updated.department,'Tesouraria');
assert.equal(updated.previousAssignee,'Anterior');
assert.equal(updated.assignedAt,'2026-11-04T00:00:00Z');
assert.equal(task.currentAssignee,'Anterior','A função não modifica o processo original');
assert.equal(applyProcessAssigneeRule(updated,rules,users,'2026-11-05T00:00:00Z'),updated,'Sem mudança não altera a referência');
assert.equal(applyProcessAssigneeRule(task,{},users,'2026-11-04T00:00:00Z'),task,'Sem regra mantém responsável');
assert.equal(applyProcessAssigneeRule(task,{'Distrato Unilateral':'uid-expired'},users,'2026-11-04T00:00:00Z'),task);

const view=renderToStaticMarkup(<ProcessAssigneeSettings actor={{...users[0],role:'Administrador'}} users={users}/>);
assert.match(view,/Responsáveis por função/);
assert.match(view,/Configuração definida por categoria de distrato/);
for(const category of PROCESS_ASSIGNEE_CATEGORIES)assert.ok(view.includes(category));
assert.match(view,/Sem responsável padrão/);

const read=(path:string)=>readFileSync(path,'utf8');
const stage=read('src/components/StageChangeModal.tsx');
const app=read('src/App.tsx');
const preferences=read('src/components/SystemPreferencesView.tsx');
const newProcess=read('src/components/NewProcessModal.tsx');
const firestoreRules=read('firestore.rules');
assert.doesNotMatch(stage,/Transferir a responsabilidade para outro membro da equipe/);
assert.doesNotMatch(stage,/reassign|setNewAssignee/);
assert.match(stage,/Configurações → Preferências administrativas → Processos/);
assert.match(preferences,/ProcessAssigneeSettings actor=\{actor\} users=\{users\}/);
assert.match(app,/watchProcessAssigneeRules/);
assert.match(app,/applyProcessAssigneeRule\(task,assigneeRulesReady/);
assert.match(app,/newTask=applyProcessAssigneeRule/);
assert.match(app,/updatedTask=applyProcessAssigneeRule/);
assert.match(newProcess,/assignedByCategory/);
assert.match(firestoreRules,/match \/flowtaskSettings\/processAssignees/);
assert.match(firestoreRules,/allow create,update: if admin\(\)/);
console.log('Responsáveis por tipo: configuração centralizada, contas ativas, reatribuição automática, regras de acesso e regressões OK.');
