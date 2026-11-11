import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import type {ProcessTask,Stage} from '../src/types';
import {isTaskCompletedOrFinal} from '../src/utils/sla';
import {
 getOverdueProcesses,getProcessesInNavigationGroup,getProcessesInFinalArchive,isProcessInNavigationGroup,
 isProcessOverdue,
} from '../src/utils/processNavigationCounts';

const stages=[
 {id:'review',name:'Conferência',order:1},
 {id:'approval',name:'Aguardando aprovação',order:2,isApprovalStage:true,
  sidebarGroups:['approvals','completed']},
 {id:'final',name:'Finalizado',order:3,isFinal:true,sidebarGroup:'completed'},
 {id:'finance',name:'Pagamento',order:4,isPaymentStage:true,sidebarGroup:'payments'},
 {id:'legacy-final',name:'Finalizado legado',order:5,isFinal:true},
 {id:'archive',name:'Arquivo',order:6,sidebarGroup:'archive'},
] as Stage[];

const row=(id:string,currentStageId:string,patch:Partial<ProcessTask>={}):ProcessTask=>({
 id,processNumber:id,clientName:id,taskName:id,currentStageId,
 currentStageStartedAt:'2026-11-09T08:00:00.000Z',currentAssignee:'Yhan',
 approvals:[],auditLogs:[],history:[],remittances:[],...patch,
} as unknown as ProcessTask);

// Cenário real relatado: o menu utiliza grupos configurados, o dashboard
// antigo contava apenas o sinalizador de conclusão (31 versus 1).
const processes=[
 ...Array.from({length:30},(_,i)=>row('approval-'+i,'approval')),
 row('completed-real','final'),
 ...Array.from({length:63},(_,i)=>row('review-'+i,'review')),
];
assert.equal(processes.length,94);
assert.equal(processes.filter(t=>isTaskCompletedOrFinal(t.currentStageId,stages)).length,1);
assert.equal(getProcessesInNavigationGroup(processes,stages,'completed').length,31);
assert.equal(getProcessesInNavigationGroup(processes,stages,'approvals').length,30);
assert.equal(getProcessesInNavigationGroup(processes,stages,'archive').length,0);
assert.equal(getProcessesInNavigationGroup(processes,stages,'payments').length,0);
assert.equal(getProcessesInNavigationGroup(processes,stages,'completed')[0].id,'approval-0');
assert.ok(!isProcessInNavigationGroup(row('review','review'),stages,'completed'));
assert.ok(isProcessInNavigationGroup(row('unclassified','legacy-final'),stages,'completed'),
 'Etapa final sem agrupamento conserva o fallback original');

const archive=row('archived','review',{isArchived:true});
const remitted=row('remitted','review',{remittances:[{
 id:'remittance-1',destination:'Arquivo & Financeiro',sentAt:'2026-11-09T10:00:00.000Z',
} as NonNullable<ProcessTask['remittances']>[number]]});
assert.equal(getProcessesInNavigationGroup([archive,remitted],stages,'archive').length,2,
 'O grupo Arquivo deve respeitar arquivamento e remessas vigentes');

const concludedStages=[...stages,{id:'concluded',name:'Concluído',order:7,sidebarGroup:'Concluído'}] as Stage[];
const unifiedArchive=getProcessesInFinalArchive([
 ...processes,
 row('concluded-group','concluded'),
 archive,
 row('archived-also-completed','final',{isArchived:true}),
],concludedStages);
assert.equal(unifiedArchive.length,34,'Arquivo inclui 31 finalizados, 1 concluído, 1 arquivado e 1 em ambos sem duplicar');
assert.equal(new Set(unifiedArchive.map(task=>task.id)).size,unifiedArchive.length);
assert.equal(getProcessesInFinalArchive([row('in-progress','review')],concludedStages).length,0,
 'Processos ativos sem classificação arquivável não podem ser movidos');
assert.equal(getProcessesInNavigationGroup([archive,remitted],stages,'payments').length,1,
 'Remessa para Arquivo & Financeiro pertence também a pagamentos');

// Prazos: o painel deve usar exatamente o mesmo cálculo da lista e da lateral.
const now=new Date('2026-11-09T21:00:00.000Z');
const past='2026-11-06T07:00:00.000Z';
const expired=row('expired','review',{currentStageStartedAt:past});
const paused=row('paused','review',{currentStageStartedAt:past,
 slaPause:{pausedAt:'2026-11-07T07:00:00.000Z',totalPausedMs:0}});
const exempt=row('exempt','final',{currentStageStartedAt:past});
assert.equal(isProcessOverdue(expired,stages,now),true);
assert.equal(isProcessOverdue(paused,stages,now),false,'Pausa anterior ao vencimento não pode gerar alerta falso');
assert.equal(isProcessOverdue(exempt,stages,now),false,'Etapas finais não vencem');
assert.deepEqual(getOverdueProcesses([expired,paused,exempt],stages,now).map(t=>t.id),['expired']);

const dashboard=readFileSync('src/components/DashboardView.tsx','utf8');
const sidebar=readFileSync('src/components/Sidebar.tsx','utf8');
const app=readFileSync('src/App.tsx','utf8');
for(const group of ['approvals','payments'] as const){
 assert.ok(dashboard.includes(`getProcessesInNavigationGroup(tasks,stages,'${group}').length`));
 assert.ok(sidebar.includes(`getProcessesInNavigationGroup(tasks,stages,'${group}').length`));
 assert.ok(app.includes(`tasks={getProcessesInNavigationGroup(tasks,stages,'${group}')}`));
 assert.ok(dashboard.includes(`onNavigateToFilter('group', '${group}')`));
}
assert.ok(sidebar.includes('getProcessesInFinalArchive(tasks,stages).length'));
assert.ok(app.includes('tasks={getProcessesInFinalArchive(tasks,stages)}'));
assert.ok(dashboard.includes('getProcessesInFinalArchive(tasks,stages).length'));
assert.ok(dashboard.includes("onNavigateToFilter('group', 'archive')"));
assert.ok(!sidebar.includes("label: 'Finalizados'"));
assert.ok(!sidebar.includes("label: 'Processos Finalizados'"));
assert.ok(sidebar.includes("label: 'Arquivo'"));
assert.ok(app.includes("tasks={getOverdueProcesses(tasks,stages,now)}"));
assert.ok(sidebar.includes("getOverdueProcesses(tasks,stages,now).length"));
assert.ok(dashboard.includes('calculateProcessSLA(t, stages, now)'),
 'Indicadores de SLA devem considerar pausas e isenções');
assert.ok(dashboard.includes('emEtapaFinalCount'),
 'Não chamar processos apenas agrupados de concluídos comprovados');
console.log('Dashboard e menu: 94 totais, 31 agrupados/1 etapa final, aprovação, pagamento, arquivo, remessas e SLA coerentes OK.');
