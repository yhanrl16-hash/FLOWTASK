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
assert.ok(app.includes('if(assigneeRulesPending)'), 'Enquanto carrega, aguarda a configuração');
assert.ok(!app.includes("if(!assigneeRulesReady){window.alert("), 'Erro de leitura não bloqueia permanentemente');
assert.ok(!app.includes("if(!assigneeRulesReady)throw Error"), 'Erro de leitura não bloqueia o avanço em lote');
assert.ok(app.includes("applyProcessAssigneeRule(task,assigneeRulesReady?assigneeRules:{},assigneeDirectory,nowIso,newStage)"), 'Falha de leitura preserva responsável mesmo com roteamento por função');
assert.ok(app.includes("authorizeProcessAction(currentUser, 'approve')"), 'Permissão de etapa permanece obrigatória');
assert.ok(app.includes("recordProcessAudit(task,'Mudança de Etapa'"), 'O registro de auditoria continua');
assert.ok(app.includes('assigneeRoutingNote'), 'Falha de configuração deixa observação no histórico');
assert.ok(app.includes('assigneeUnavailable:assigneeRulesUnavailable'), 'Exibe o aviso pela Central de Notificações');
assert.ok(app.includes('buildGlobalStatusNotices('), 'Os estados globais são encaminhados à Central');
assert.ok(!app.includes('assigneeRulesUnavailable&&<div role="alert"'), 'Não duplicar o aviso na página');
assert.ok(app.includes('assigneeRulesWarning={assigneeRulesUnavailable'), 'Envia o aviso ao modal');
assert.ok(modal.includes('assigneeRulesWarning&&<p role="alert"'), 'Modal mostra aviso');
assert.match(rules,/match \/flowtaskSettings\/processAssignees\s*\{\s*allow read: if active\(\);/,'A regra do repositório permite leitura para contas ativas');
assert.match(rules,/allow create,update: if admin\(\)/,'A escrita da configuração deve continuar restrita');
assert.match(service,/onSnapshot\(ref,/,'A configuração permanece conectada em tempo real');
console.log('Falha ao ler responsáveis: movimentação autorizada não fica presa; responsável preservado e aviso exibido.');
