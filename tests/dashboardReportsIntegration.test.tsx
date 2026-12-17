import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {resolveNavigationHeading} from '../src/utils/navigationHeader';

const app=readFileSync('src/App.tsx','utf8');
const sidebar=readFileSync('src/components/Sidebar.tsx','utf8');
const reports=readFileSync('src/components/ReportsView.tsx','utf8');
const dashboard=readFileSync('src/components/DashboardView.tsx','utf8');
const charts=readFileSync('src/components/OperationalCharts.tsx','utf8');

const ops=readFileSync('src/components/OperationsCenter.tsx','utf8');
assert.ok(app.includes("useState<'overview'|'reports'|'intelligence'|'automation'>('overview')"),'Visão geral inicial; atalhos de relatórios permanecem disponíveis sem duplicar processos');
assert.ok(ops.includes('aria-label="Atalhos da visão geral"'));
assert.ok(!dashboard.includes('Bem-vindo ao seu painel'));
assert.ok(dashboard.includes('ft-glass-head-actions')&&dashboard.includes('aria-label="Período dos gráficos"'));
assert.ok(dashboard.includes('Editar cores das caixas')&&dashboard.includes('Novo processo'));
assert.ok(dashboard.indexOf('ft-glass-head-actions')<dashboard.indexOf('ft-glass-kpis'));
assert.ok(ops.includes('id="ops-section-overview"')&&ops.includes('id="ops-section-reports"'));
assert.match(ops,/section="integrated"/);
assert.equal((ops.match(/<DashboardView\b/g)||[]).length,1,'Um DashboardView para os dados detalhados');
assert.equal((app.match(/<ReportsView\b/g)||[]).length,1,'Uma ReportsView');
assert.ok(app.includes('tasks={tasks} stages={stages} users={users} now={now}'));
assert.ok(ops.includes('tasks:scope,stages,users,now'));
assert.ok(ops.includes('hidden={!dataReady}'), 'Relatórios não exibem dados provisórios');
assert.ok(!sidebar.includes("id: 'reports',\n      label: 'Relatórios'"));
assert.ok(app.includes("if(currentView==='reports')")&&app.includes("if(view==='reports')"));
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
