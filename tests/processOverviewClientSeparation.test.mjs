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
assert.match(area,/<section aria-label="Dados cadastrais complementares e auditoria"/,'Dados cadastrais ficam visíveis sem expansão');
assert.doesNotMatch(area,/<details\b|<summary\b/,'Não recolher os dados principais da aba Resumo');
assert.match(overview,/<section className=\{detail\} aria-label="Descrição e instruções \/ observações"/);
assert.match(overview,/<section className=\{detail\} aria-label="Responsáveis por função e equipe"/);
assert.doesNotMatch(overview,/<details\b|<summary\b/,'Observações e equipe também ficam acessíveis diretamente');
assert.ok(area.includes('ft-summary-command-center')&&area.includes('ft-summary-cadastral-body'),'Layout cadastral exclusivo do Resumo');
assert.ok(overview.indexOf('cadastro:children')<overview.indexOf('<section aria-label="Resumo financeiro"'),'Cadastro permanece disponível na composição inicial');
assert.ok(overview.includes('ft-summary-identity')&&overview.includes('ft-summary-grid')&&overview.includes('ft-summary-actions'));
const css=readFileSync('src/index.css','utf8');
assert.ok(css.includes('grid-template-columns:repeat(auto-fit,minmax(min(100%,190px),1fr))'),'Grade adapta ao espaço efetivo, sem duas colunas fixas');
assert.ok(css.includes('.ft-summary-actions {position:static;z-index:auto;}'),'Rodapé não sobrepõe conteúdo do cadastro');
const organizer=readFileSync('src/components/SummaryWindowOrganizer.tsx','utf8');
assert.ok(overview.includes('<SummaryWindowOrganizer')&&organizer.includes('ft-summary-columns')&&organizer.includes("renderLane('left')")&&organizer.includes("renderLane('right')"),'Cadastro e operação podem ocupar colunas independentes');
assert.ok(overview.includes('observacoes:')&&overview.includes('equipe:'),'Observações e equipe são janelas individuais');
assert.match(css,/@container \(min-width:760px\)\s*\{\s*\.flowtask-app \[data-command-tab="resumo"\] \.ft-summary-columns\s*\{\s*grid-template-columns:minmax\(0,1\.08fr\) minmax\(0,1fr\)/,'Duas janelas lado a lado conforme a largura real do resumo');
assert.ok(css.includes('.ft-summary-organizer .ft-summary-columns > :only-child {grid-column:1/-1;}'),'Coluna única ocupa a largura disponível');
assert.ok(area.includes('userId={currentUser.id}'),'Preferências individualizadas por usuário autenticado');
assert.ok(!area.includes('formatCpfCnpj'),'Documentos pessoais não são duplicados no modal');
assert.ok(!area.includes('CLI-0000'),'Não inventar identificação de cliente');

for(const label of ['Etapa atual','Responsável atual','Abertura','Previsão de conclusão','Descrição e instruções','Última movimentação'])
 assert.ok(overview.includes(label),'Resumo operacional deve conter '+label);
for(const word of ['task.clientName','task.clientId','task.enterprise','task.loteamento','task.quadra','task.lote','task.companySpe'])
 assert.ok(client.includes(word),'Cadastro deve conter '+word);
for(const word of ['task.currentAssignee','task.priority','task.expectedEndAt','task.description','ProcessStandardCommentCard'])
 assert.ok(!client.includes(word),'Cadastro não deve conter informação operacional '+word);
assert.ok(client.includes('grid grid-cols-1 gap-x-8 gap-y-5 sm:grid-cols-2'),'Dados cadastrais permanecem em grade simples e responsiva, sem cartões desnecessários');
assert.ok(client.includes('aria-label={\'Editar \'+item.title}'),'Edição individual do cadastro continua acessível');
assert.ok(overview.includes('ft-process-compact-overview')&&overview.includes('ft-summary-financial'),'Painel compacto, sem cartões individuais de indicadores');
assert.ok(!overview.includes("label:'Prioridade'"),'Prioridade não deve reaparecer na grade inferior');
assert.ok(modal.includes('data-testid="process-sla-priority"'),'Prioridade deve constar no painel global de SLA');
assert.ok(modal.includes('data-testid="process-priority-select"'),'Prioridade deve poder ser alterada dentro do SLA');
assert.ok(!modal.includes('data-testid="process-priority-header"'),'Remover duplicidade de prioridade no cabeçalho');
for(const color of ['border-rose-400','border-orange-300','border-amber-300','border-emerald-300'])
 assert.ok(modal.includes(color),'Cores da prioridade no SLA devem refletir urgência: '+color);
assert.ok(client.includes('onOpenEdit(task)'),'Edição cadastral continua disponível');
assert.ok(overview.includes("onNavigate('etapas')"),'Histórico completo acessível na aba unificada de etapas e timers');
console.log('Resumo e Dados do cliente separados, sem informações redundantes, cartões semânticos e cadastro preservado.');
