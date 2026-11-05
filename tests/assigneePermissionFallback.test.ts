import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {ASSIGNEE_CONFIG_UNAVAILABLE_NOTICE,isAssigneeConfigPending,isAssigneeConfigUnavailable} from '../src/utils/assigneeRulesAvailability';
import {applyProcessAssigneeRule} from '../src/utils/processAssigneeRouting';
import type {ProcessTask} from '../src/types';

assert.equal(isAssigneeConfigPending(false,''),true,'Aguarda enquanto não há resposta da configuração');
assert.equal(isAssigneeConfigPending(false,'Missing or insufficient permissions.'),false,'Não bloquear permanentemente após erro');
assert.equal(isAssigneeConfigUnavailable(false,'Missing or insufficient permissions.'),true);
assert.equal(isAssigneeConfigUnavailable(true,'Missing or insufficient permissions.'),false);
assert.equal(isAssigneeConfigUnavailable(false,''),false);
assert.match(ASSIGNEE_CONFIG_UNAVAILABLE_NOTICE,/mantém o responsável atual/);

const before={id:'p-1',currentStageId:'stage-6',currentAssignee:'Responsável Atual',
 department:'Administrativo',category:'Distrato Unilateral'} as ProcessTask;
const fallback=applyProcessAssigneeRule(before,{},[],new Date().toISOString());
assert.equal(fallback,before,'Quando a consulta falha, não inventar novo responsável');

const app=readFileSync('src/App.tsx','utf8');
const modal=readFileSync('src/components/StageChangeModal.tsx','utf8');
const rules=readFileSync('firestore.rules','utf8');
const service=readFileSync('src/services/processAssigneeSettings.ts','utf8');
assert.match(app,/if(assigneeRulesPending)/,'Ainda carrega enquanto não veio resposta');
assert.doesNotMatch(app,/if(!assigneeRulesReady){window\.alert/,'Não bloquear após erro de permissão');
assert.doesNotMatch(app,/if(!assigneeRulesReady)throw Error/,'Não bloquear lote após erro');
assert.match(app,/applyProcessAssigneeRule(task,assigneeRulesReady?assigneeRules:{}/,'Sem regra, manter responsável atual');
assert.match(app,/if (?\!?authorizeProcessAction\(currentUser, 'approve'\)/,'A autorização real de processo continua');
assert.match(app,/recordProcessAudit\(task,'Mudança de Etapa'/,'Auditoria de etapa continua');
assert.match(app,/assigneeRoutingNote/,'Fallback precisa registrar aviso');
assert.match(app,/assigneeRulesUnavailable&&<div role="alert"/,'Aviso persistente enquanto faltarem permissões');
assert.match(app,/assigneeRulesWarning=\{assigneeRulesUnavailable/,'Aviso no modal de transição');
assert.match(modal,/assigneeRulesWarning&&<p role="alert"/);
assert.match(rules,/match \/flowtaskSettings\/processAssignees\s*\{\s*allow read: if active\(\);/,'A regra do repositório permite leitura para contas ativas');
assert.match(rules,/allow create,update: if admin\(\)/,'A escrita da configuração deve continuar restrita');
assert.match(service,/onSnapshot\(ref,/,'A configuração permanece conectada em tempo real');
console.log('Falha ao ler responsáveis: movimentação autorizada não fica presa; responsável preservado e aviso exibido.');
