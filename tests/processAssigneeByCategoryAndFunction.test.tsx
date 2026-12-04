import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import React from 'react';
import {renderToStaticMarkup} from 'react-dom/server';
import {ProcessAssigneeSettings} from '../src/components/ProcessAssigneeSettings';
import {
 PROCESS_ASSIGNEE_CATEGORIES,PROCESS_ASSIGNEE_FUNCTIONS,
 processAssigneeFunctionForStage,selectConfiguredAssignee,applyProcessAssigneeRule,validateProcessAssigneeRules,buildAssigneeDirectory,participantAssigneeId,
 resolveDirectoryPerson,directoryPersonLabel,type ProcessAssigneeRules,
} from '../src/utils/processAssigneeRouting';
import type {AccountProfile} from '../src/services/accessPolicy';
import type {ProcessTask,Stage} from '../src/types';

const users=[
 {id:'uid-admin',name:'Administrador',department:'Diretoria',active:true},
 {id:'uid-general',name:'Padrão',department:'Processos',active:true},
 {id:'uid-revisao',name:'Revisor',department:'Tributos',active:true},
 {id:'uid-aprovador',name:'Aprovador',department:'Jurídico',active:true},
 {id:'uid-pagamento',name:'Pagador',department:'Financeiro',active:true},
 {id:'uid-inativo',name:'Antigo',department:'Financeiro',active:false},
] satisfies Pick<AccountProfile,'id'|'name'|'department'|'active'>[];
const rules:ProcessAssigneeRules={
 'Distrato Unilateral':'uid-general',
 'Distrato Bilateral':'uid-aprovador',
 'Acordo Jurídico':'uid-general',
 byFunction:{
  'Distrato Unilateral':{conferencia:'uid-revisao',pagamento:'uid-pagamento',aprovacao:'uid-aprovador'},
  'Distrato Bilateral':{pagamento:'uid-pagamento'},
 },
};
assert.deepEqual(PROCESS_ASSIGNEE_CATEGORIES,['Distrato Unilateral','Distrato Bilateral','Acordo Jurídico']);
assert.deepEqual(PROCESS_ASSIGNEE_FUNCTIONS.map(role=>role.id),['montagem','conferencia','correcao','aprovacao','assinatura','pagamento','entrega','arquivo']);
assert.equal(validateProcessAssigneeRules(rules,users),null);
const stage=(name:string,flags:Partial<Stage>={})=>({name,...flags});
assert.equal(processAssigneeFunctionForStage(stage('Em Conferência')),'conferencia');
assert.equal(processAssigneeFunctionForStage(stage('Montagem do processo')),'montagem');
assert.equal(processAssigneeFunctionForStage(stage('Aguardando Arquivo')),'arquivo');
assert.equal(selectConfiguredAssignee('Distrato Unilateral',{byFunction:{'Distrato Unilateral':{arquivo:'uid-pagamento'}}},users,stage('Aguardando Arquivo'))?.id,'uid-pagamento');
assert.equal(processAssigneeFunctionForStage(stage('Revisão do processo')),'conferencia');
assert.equal(processAssigneeFunctionForStage(stage('Aguardando Correção')),'correcao');
assert.equal(processAssigneeFunctionForStage(stage('Em Aprovação')),'aprovacao');
assert.equal(processAssigneeFunctionForStage(stage('Aguardando Assinatura')),'assinatura');
assert.equal(processAssigneeFunctionForStage(stage('Pagamento em Andamento')),'pagamento');
assert.equal(processAssigneeFunctionForStage(stage('Etapa configurada', {isPaymentStage:true})),'pagamento');
assert.equal(processAssigneeFunctionForStage(stage('Etapa configurada', {isApprovalStage:true})),'aprovacao');
assert.equal(processAssigneeFunctionForStage(stage('Finalizado', {isFinal:true})),null);
assert.equal(processAssigneeFunctionForStage(stage('Cancelado', {isCanceled:true})),null);
assert.equal(processAssigneeFunctionForStage(stage('Etapa personalizada sem função')),null);
assert.equal(selectConfiguredAssignee('Distrato Unilateral',rules,users,stage('Em Conferência'))?.name,'Revisor');
assert.equal(selectConfiguredAssignee('Distrato Unilateral',rules,users,stage('Em Aprovação'))?.name,'Aprovador');
assert.equal(selectConfiguredAssignee('Distrato Unilateral',rules,users,stage('Aguardando Pagamento'))?.name,'Pagador');
assert.equal(selectConfiguredAssignee('Distrato Unilateral',rules,users,stage('Aguardando Correção'))?.name,'Padrão','Sem responsável por função, usa padrão da categoria');
assert.equal(selectConfiguredAssignee('Distrato Bilateral',rules,users,stage('Aguardando Pagamento'))?.name,'Pagador');
assert.equal(selectConfiguredAssignee('Distrato Bilateral',rules,users,stage('Em Conferência'))?.name,'Aprovador','Configurações de categorias não são misturadas');
assert.equal(selectConfiguredAssignee('Acordo Jurídico',rules,users,stage('Em Conferência'))?.name,'Padrão');
assert.equal(selectConfiguredAssignee('Distrato Unilateral',rules,users)?.name,'Padrão','Compatível com cadastro anterior sem etapa');
assert.equal(selectConfiguredAssignee('Distrato Unilateral',{
 ...rules,byFunction:{'Distrato Unilateral':{conferencia:'uid-inativo'}}
},users,stage('Em Conferência'))?.name,'Padrão','Conta inativa não recebe processo');
assert.equal(selectConfiguredAssignee('Distrato Unilateral',{
 byFunction:{'Distrato Unilateral':{conferencia:'uid-inativo'}}
},users,stage('Em Conferência')),null,'Sem alternativa válida não reatribuir');

const task={id:'p-1',category:'Distrato Unilateral',currentAssignee:'Atual',
 department:'Atendimento',previousAssignee:undefined} as unknown as ProcessTask;
const routed=applyProcessAssigneeRule(task,rules,users,'2026-11-16T12:00:00Z',stage('Em Conferência'));
assert.equal(routed.currentAssignee,'Revisor');
assert.equal(routed.department,'Tributos');
assert.equal(routed.previousAssignee,'Atual');
assert.equal(routed.assignedAt,'2026-11-16T12:00:00Z');
assert.equal(task.currentAssignee,'Atual','Não reatribuir retroativamente a tarefa original');
const noRule=applyProcessAssigneeRule(task,{},users,'2026-11-16T12:00:00Z',stage('Em Conferência'));
assert.strictEqual(noRule,task,'Sem configuração preserva responsável original');

assert.match(validateProcessAssigneeRules({...rules,byFunction:{'Distrato Unilateral':{pagamento:'uid-inativo'}}},users)||'',/conta ativa/);
assert.match(validateProcessAssigneeRules({...rules,byFunction:{'Distrato Unilateral':{desconhecida:'uid-general'} as never}},users)||'',/Função inválida/);
assert.match(validateProcessAssigneeRules({...rules,byFunction:{'Categoria fictícia':{pagamento:'uid-general'}} as never},users)||'',/Categoria de distrato inválida/);

const markup=renderToStaticMarkup(<ProcessAssigneeSettings actor={{...users[0],role:'Administrador'} as AccountProfile}
 users={users as AccountProfile[]}/>);
assert.ok(markup.includes('Responsáveis por função'));
assert.ok(markup.includes('Configuração definida por categoria de distrato.'));
for(const category of PROCESS_ASSIGNEE_CATEGORIES)assert.ok(markup.includes(category),'Seletor apresenta '+category);
for(const role of PROCESS_ASSIGNEE_FUNCTIONS)assert.ok(markup.includes(role.label),'Configuração inclui função '+role.label);
assert.ok(markup.includes('aria-label="Responsável padrão por Distrato Unilateral"'));

const service=readFileSync('src/services/processAssigneeSettings.ts','utf8');
const app=readFileSync('src/App.tsx','utf8');
const rulesSource=readFileSync('firestore.rules','utf8');
assert.ok(service.includes('functionAssignments'),'Firestore persiste responsáveis separados por função e categoria');
assert.ok(service.includes('rules.byFunction?.[category]?.[role.id]'),'Cada combinação usa o próprio responsável');
assert.ok(app.includes('assigneeDirectory,nowIso,newStage'),'Mudança de etapa roteada pela função da etapa de destino');
assert.ok(app.includes('stages.find(stage=>stage.id===newTask.currentStageId)'),'Cadastro respeita a etapa inicial');
assert.ok(app.includes('stages.find(stage=>stage.id===updatedTask.currentStageId)'),'Atualização de etapa alternativa também roteia');
assert.ok(rulesSource.includes('validProcessCategoryFunctionAssignees'),'Regras Firestore exigem categorias válidas');
assert.ok(rulesSource.includes('validProcessFunctionAssignees'),'Regras Firestore limitam funções permitidas');
console.log('Responsáveis por função: configuração por categoria, atribuição por etapa, fallbacks e regras Firestore: OK.');

const identityManager=readFileSync('src/components/AccountManagementView.tsx','utf8');
assert.ok(identityManager.includes("id:'stageResponsibilities',label:'Responsáveis por etapa'"));
assert.ok(identityManager.includes('<ProcessAssigneeSettings actor={profile} users={users} stages={stages}/>'));

const participant={id:'p1',name:'Recebedor externo',department:'Arquivo',jobTitle:'Arquivista',active:true,linkedUserId:'',functions:[],createdAt:'2026-12-04',createdBy:'admin',updatedAt:'2026-12-04'};
const directory=buildAssigneeDirectory(users,[participant]);
const participantRules:ProcessAssigneeRules={byFunction:{'Distrato Unilateral':{arquivo:participantAssigneeId(participant.id),entrega:participantAssigneeId(participant.id)}}};
assert.equal(validateProcessAssigneeRules(participantRules,directory),null);
assert.equal(selectConfiguredAssignee('Distrato Unilateral',participantRules,directory,stage('Arquivo'))?.name,participant.name);
assert.equal(selectConfiguredAssignee('Distrato Unilateral',participantRules,buildAssigneeDirectory(users,[{...participant,active:false}]),stage('Arquivo')),null);
assert.ok(markup.includes('Participantes cadastrados'));

const specific:ProcessAssigneeRules={...rules,byStage:{'Distrato Unilateral':{'custom-stage':users[0].id}}};
assert.equal(validateProcessAssigneeRules(specific,users),null);
assert.equal(selectConfiguredAssignee('Distrato Unilateral',specific,users,{...stage('Etapa personalizada'),id:'custom-stage'})?.id,users[0].id);
assert.ok(markup.includes('Responsáveis por etapa do fluxo'));

assert.equal(routed.currentAssigneeId,'uid-revisao');
const sameNames=[{id:'a',name:'Mesmo Nome',department:'Arquivo',active:true,jobTitle:'Arquivista'},{id:'b',name:'Mesmo Nome',department:'Financeiro',active:true,jobTitle:'Analista'}];
assert.equal(resolveDirectoryPerson(sameNames,'Mesmo Nome'),undefined);
assert.equal(resolveDirectoryPerson(sameNames,'a')?.jobTitle,'Arquivista');
assert.match(directoryPersonLabel(sameNames[1]),/Analista/);
assert.equal(applyProcessAssigneeRule(task,participantRules,directory,'2026-12-04',stage('Arquivo')).currentAssigneeId,participantAssigneeId(participant.id));
assert.ok(app.includes('<PersonDirectoryProvider'));
for(const path of ['src/components/ProcessAssigneeSettings.tsx','src/components/WorkflowParticipantAssignments.tsx','src/components/ProcessDetailModal.tsx','src/components/NewProcessModal.tsx','src/components/EditProcessModal.tsx','src/components/accounts/JobTitlesSection.tsx','src/components/accounts/WorkflowParticipantsSection.tsx'])assert.ok(readFileSync(path,'utf8').includes('usePersonDirectory'),path);
