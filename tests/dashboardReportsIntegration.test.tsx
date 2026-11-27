import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {resolveNavigationHeading} from '../src/utils/navigationHeader';

const app=readFileSync('src/App.tsx','utf8');
const sidebar=readFileSync('src/components/Sidebar.tsx','utf8');
const reports=readFileSync('src/components/ReportsView.tsx','utf8');
const dashboard=readFileSync('src/components/DashboardView.tsx','utf8');
const charts=readFileSync('src/components/OperationalCharts.tsx','utf8');

assert.ok(app.includes("useSessionDraftState<'overview'|'reports'>"),
 'A subaba selecionada persiste sem criar um novo estado dos processos');
assert.ok(app.includes('aria-label="Painéis de Dashboard e Relatórios"'));
assert.ok(app.includes('Bem-vindo, {currentUser.name}!'),'Saudação compartilhada deve identificar o usuário autenticado');
assert.ok(app.indexOf('Bem-vindo, {currentUser.name}!')<app.indexOf('aria-label="Painéis de Dashboard e Relatórios"'),
 'As guias ficam imediatamente abaixo da saudação');
assert.equal((app.match(/Bem-vindo, \{currentUser.name\}!/g)||[]).length,1,'A saudação não pode se duplicar');
assert.ok(!dashboard.includes('Bem-vindo ao seu painel'),'O cabeçalho não fica escondido pela guia ativa');
assert.ok(dashboard.includes('ft-glass-head-actions'),'Ferramentas aparecem depois das guias, dentro da visão geral');
assert.ok(dashboard.includes('aria-label="Período dos gráficos"'));
assert.ok(dashboard.includes('Editar cores das caixas')&&dashboard.includes('Novo processo'),
 'Todos os controles existentes devem permanecer');
assert.ok(dashboard.indexOf('ft-glass-head-actions')<dashboard.indexOf('ft-glass-kpis'),
 'Controles antecedem os indicadores sem alterar o conteúdo');

assert.ok(app.includes("['overview','Visão geral']")&&app.includes("['reports','Relatórios e gráficos']"),
 'Ambas as seções permanecem acessíveis no mesmo Dashboard');
assert.ok(app.includes('hidden={dashboardTab!==\'overview\'}'));
assert.ok(app.includes('hidden={dashboardTab!==\'reports\'}'));
assert.equal(app.split('<DashboardView').length-1,1,
 'Visão geral preserva exatamente uma instância do DashboardView original');
assert.equal(app.split('<ReportsView').length-1,1,
 'Relatórios preservam exatamente uma instância de ReportsView original');
assert.ok(app.includes('<ReportsView tasks={tasks} stages={stages} users={users} now={now} onOpenTask={task=>setSelectedTask(tasks.find(item=>item.id===task.id)||task)}/>'),
 'Ambos compartilham o estado canônico, sem duplicar processos ou cálculos');
assert.ok(app.includes('tasks={tasks}\n                  stages={stages}\n                  users={users}\n                  now={now}'),
 'Dashboard também continua recebendo os mesmos processos, etapas, usuários e relógio');
assert.ok(!sidebar.includes("id: 'reports',\n      label: 'Relatórios'"),
 'Não criar duas guias independentes para o mesmo relatório');
assert.ok(sidebar.includes("navItems.findIndex(item=>item.id==='advanced_settings')"),
 'Categorias personalizadas permanecem no menu principal antes das configurações');
assert.ok(app.includes("if(currentView==='reports')"),
 'A navegação anterior de Relatórios permanece acessível como rota legada');
assert.ok(app.includes("if(view==='reports')"),
 'Atalhos de Relatórios abrem o novo painel sem duplicar a página');
assert.equal(resolveNavigationHeading('dashboard',{dashboardTab:'reports'}).title,'Relatórios e gráficos');
assert.equal(resolveNavigationHeading('dashboard',{dashboardTab:'overview'}).title,'Dashboard');
assert.ok(reports.includes('<OperationalCharts metrics={controlMetrics} onOpenTask={onOpenTask}/>'),
 'Os gráficos permanecem alimentados pelo período selecionado no relatório');
assert.ok(reports.indexOf('<OperationalCharts metrics={controlMetrics} onOpenTask={onOpenTask}/>')<
 reports.indexOf('Tempo médio por passagem'),
 'Gráficos devem aparecer no topo do painel antes dos cards');
assert.ok(charts.includes('Distribuição por prioridade'));
assert.ok(dashboard.includes('onNavigateToFilter'),'Atalhos e indicadores da visão geral continuam ativos');
assert.ok(reports.includes('handleDownloadPDF')&&reports.includes('handleExportCSV')&&reports.includes('exportArchiveRemittancePDF'),
 'Exportações PDF, CSV e remessas continuam disponíveis');
console.log('Dashboard/Relatórios: junção visual, gráficos no topo, rotas antigas e dados canônicos preservados.');
