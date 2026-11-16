import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';

const modal=readFileSync('src/components/ProcessDetailModal.tsx','utf8');
const overview=readFileSync('src/components/ProcessOverviewTab.tsx','utf8');
const client=readFileSync('src/components/ProcessClientTab.tsx','utf8');

// A aba Resumo reúne dados do cliente e painel operacional no mesmo lugar.
const area=modal.slice(modal.indexOf("{visibleTab === 'resumo' &&"),modal.indexOf("{activeTab === 'maintenance' &&"));
assert.ok(area.includes('<ProcessOverviewTab'),'Resumo deve apresentar painel operacional próprio');
assert.ok(area.includes('<ProcessClientTab'),'Resumo deve incluir dados do cliente sem tela duplicada');
assert.equal((area.match(/<ProcessClientTab/g)||[]).length,1,'Cadastro aparece uma única vez');
assert.ok(!area.includes('<WorkflowParticipantAssignments'),'Equipe é gerenciada dentro do Resumo operacional');
assert.ok(!area.includes('<ProcessStandardCommentCard'),'Gerador de comentários não deve duplicar no Resumo');
assert.equal((area.match(/<ProcessCustomFields/g)||[]).length,1,'Campos específicos são apresentados uma vez, em grupo próprio do Resumo');
assert.ok(area.includes('showCustomFields={false}'),'O painel do cliente não repete os campos específicos já exibidos no grupo próprio');
assert.ok(!area.includes('formatCpfCnpj'),'Documentos pessoais não são duplicados no modal');
assert.ok(!area.includes('CLI-0000'),'Não inventar identificação de cliente');

for(const label of ['Etapa atual','Prioridade','Responsável atual','Abertura','Previsão de conclusão','Departamento','Descrição e instruções','Última movimentação'])
 assert.ok(overview.includes(label),'Resumo operacional deve conter '+label);
for(const word of ['task.clientName','task.clientId','task.enterprise','task.loteamento','task.quadra','task.lote','task.companySpe'])
 assert.ok(client.includes(word),'Cadastro deve conter '+word);
for(const word of ['task.currentAssignee','task.priority','task.expectedEndAt','task.description','ProcessStandardCommentCard'])
 assert.ok(!client.includes(word),'Cadastro não deve conter informação operacional '+word);
for(const color of ['border-sky-300','border-indigo-300','border-teal-300','border-emerald-300','border-violet-300'])
 assert.ok(client.includes(color),'Caixas do cadastro devem ter cores sugestivas: '+color);
for(const color of ['border-rose-400','border-orange-300','border-amber-300','border-emerald-300'])
 assert.ok(overview.includes(color),'Cores de prioridade devem refletir urgência: '+color);
assert.ok(client.includes('onOpenEdit(task)'),'Edição cadastral continua disponível');
assert.ok(overview.includes("onNavigate('etapas')"),'Histórico completo acessível na aba unificada de etapas e timers');
console.log('Resumo e Dados do cliente separados, sem informações redundantes, cartões semânticos e cadastro preservado.');
