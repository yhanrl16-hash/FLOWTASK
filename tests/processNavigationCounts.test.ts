import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import type {ProcessTask,Stage} from '../src/types';
import {isTaskCompletedOrFinal} from '../src/utils/sla';
import {
 getOverdueProcesses,getProcessesInNavigationGroup,getUnifiedArchiveProcesses,isProcessInNavigationGroup,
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
 approvals:[],auditLogs:[],history:[],remittances:[],customFields:{CAMINHO:'Z:/teste.pdf'},comments:[],pendings:[{id:'post-approval:collection-status-52',status:'concluida',completedAt:'2026-11-09T08:00:00Z'},{id:'post-approval:capys-responsible-comment',status:'concluida',completedAt:'2026-11-09T08:00:00Z',notes:'Destinatário CAPYS: Pessoa de teste'}],...patch,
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
assert.equal(getUnifiedArchiveProcesses(processes,stages).length,0,'Finalizados sem remessa não entram no Arquivo');
assert.equal(getProcessesInNavigationGroup(processes,stages,'payments').length,0);
assert.equal(getProcessesInNavigationGroup(processes,stages,'completed')[0].id,'approval-0');
assert.ok(!isProcessInNavigationGroup(row('review','review'),stages,'completed'));
assert.ok(isProcessInNavigationGroup(row('unclassified','legacy-final'),stages,'completed'),
 'Etapa final sem agrupamento conserva o fallback original');

const archive=row('archived','review',{isArchived:true,remittances:[{destination:'Arquivo Geral',sentAt:'2026-11-09T10:00:00Z',effectiveSentAt:'2026-11-09T09:00:00.000Z'} as NonNullable<ProcessTask['remittances']>[number]]});
const remitted=row('remitted','review',{remittances:[{
 id:'remittance-1',destination:'Arquivo & Financeiro',sentAt:'2026-11-09T10:00:00.000Z',effectiveSentAt:'2026-11-09T09:00:00.000Z',
} as NonNullable<ProcessTask['remittances']>[number]]});
assert.equal(getProcessesInNavigationGroup([archive,remitted],stages,'archive').length,2,
 'O grupo Arquivo deve respeitar arquivamento e remessas vigentes');
assert.equal(getProcessesInNavigationGroup([archive,remitted],stages,'payments').length,0,
 'Remessa ao Financeiro não comprova data e número de pagamento');

// Prazos: o painel deve usar exatamente o mesmo cálculo da lista e da lateral.
const now=new Date('2026-11-09T21:00:00.000Z');
const past='2026-11-02T07:00:00.000Z';
const expired=row('expired','review',{currentStageStartedAt:past});
const paused=row('paused','review',{currentStageStartedAt:past,
 slaPause:{pausedAt:'2026-11-03T07:00:00.000Z',totalPausedMs:0}});
const latePaused=row('late-paused','review',{currentStageStartedAt:past,
 slaPause:{pausedAt:'2026-11-09T14:00:00.000Z',totalPausedMs:0}});
const exempt=row('exempt','final',{currentStageStartedAt:past});
assert.equal(isProcessOverdue(expired,stages,now),true);
assert.equal(isProcessOverdue(paused,stages,now),false,'Pausa anterior ao vencimento não pode gerar alerta falso');
assert.equal(isProcessOverdue(latePaused,stages,now),false,'Pausa após vencimento suspende o alerta e não soma atraso durante a pausa');
assert.equal(isProcessOverdue(exempt,stages,now),false,'Etapas finais não vencem');
assert.deepEqual(getOverdueProcesses([expired,paused,latePaused,exempt],stages,now).map(t=>t.id),['expired']);

const finishedStages=[...stages,{id:'custom-done',name:'Concluído',order:7,sidebarGroup:'Concluído'} as Stage];
const unified=[row('both','final',{isArchived:true,remittances:archive.remittances}),row('custom','custom-done'),row('final-only','final')];
assert.deepEqual(getUnifiedArchiveProcesses(unified,finishedStages).map(item=>item.id),['both'],
 'Arquivo inclui apenas arquivados com requisitos concluídos');
const dashboardView=readFileSync('src/components/DashboardView.tsx','utf8');
const dashboard=dashboardView+readFileSync('src/utils/dashboardSnapshot.ts','utf8');
const sidebar=readFileSync('src/components/Sidebar.tsx','utf8');
const navLists=readFileSync('src/utils/navigationGroupCounts.ts','utf8');
const app=readFileSync('src/App.tsx','utf8');
for(const group of ['approvals','payments','completed'] as const){
 assert.ok(dashboard.includes(group==='approvals'?'approvalNavigationCount(tasks,stages,now)':`getProcessesInNavigationGroup(tasks,stages,'${group}').length`),
  'Dashboard deve usar o grupo real: '+group);
 assert.ok(navLists.includes(group==='approvals'?'getApprovalNavigationBuckets(tasks,stages,now)':`getProcessesInNavigationGroup(tasks,stages,'${group}')`),
  'Menu deve contar o mesmo grupo: '+group);
 assert.ok(app.includes(group==='approvals'?'tasks={buckets[approvalTab]}':`tasks={getProcessesInNavigationGroup(tasks,stages,'${group}')}`),
  'Clique no menu deve abrir o mesmo conjunto: '+group);
 assert.ok(dashboard.includes(`onNavigateToFilter('group', '${group}')`),
  'Clique no card deve abrir a lista visual correta: '+group);
}
assert.ok(navLists.includes('getArchiveNavigationBuckets(tasks,stages)')&&dashboard.includes('archiveNavigationCount(tasks,stages)'),'Contagem do Arquivo soma as duas subguias reais');
assert.ok(app.includes('tasks={archiveBuckets[archiveTab]}')&&app.includes('getArchiveNavigationBuckets(tasks,stages)'),'Arquivo usa a lista única');
assert.ok(sidebar.includes("id: 'completed'"),'Finalizados permanece disponível no catálogo interno');
assert.ok(app.includes("tasks={getOverdueProcesses(tasks,stages,now)}"));
assert.ok(navLists.includes("getOverdueProcesses(tasks,stages,now)"));
assert.ok(dashboard.includes('calculateProcessSLA(t, stages, now)'),
 'Indicadores de SLA devem considerar pausas e isenções');
assert.ok(dashboard.includes('emEtapaFinalCount'),
 'Não chamar processos apenas agrupados de concluídos comprovados');
const sharedProcessesSource=readFileSync('src/services/sharedProcesses.ts','utf8');
const sharedStagesSource=readFileSync('src/services/sharedStages.ts','utf8');
assert.ok(sharedProcessesSource.includes('includeMetadataChanges:true')&&sharedProcessesSource.includes('if(snapshot.metadata.fromCache)return;'),
 'Snapshot incompleto do cache não deve substituir a lista canônica do Firestore');
assert.ok(sharedStagesSource.includes('includeMetadataChanges:true')&&sharedStagesSource.includes('if(snapshot.metadata.fromCache)return;'),
 'Configuração de etapas em cache não pode redefinir SLA e grupos antes da confirmação');
assert.ok(app.includes("currentView === 'overdue' && sharedReady && sharedStagesReady"),
 'Lista de vencidos exige processos e etapas confirmados');
assert.ok(app.includes('processDataReady={sharedReady&&sharedStagesReady&&!sharedError&&!sharedStagesError&&processSyncPending===0}'),
 'Menu usa a mesma condição de prontidão da listagem');
assert.ok(sidebar.includes('processDataReady&&preferences.showCounts&&count!==undefined'),
 'Não apresentar badge falso durante carregamento inicial');
console.log('Dashboard e menu: 94 totais, 31 agrupados/1 etapa final, aprovação, pagamento, arquivo, remessas e SLA coerentes OK.');

const noEvidence=row('archive-stage-only','archive');
const financeOnly=row('finance-only','final',{isArchived:true,archiveDestination:'Depto Financeiro'});
const recordedWithMissingRequirements={...remitted,pendings:[],customFields:{}};
const subsequentFinance={...remitted,id:'subsequent-finance',remittances:[...(remitted.remittances||[]),{...remitted.remittances![0],id:'finance',destination:'Depto Financeiro' as const,sentAt:'2026-11-10T10:00:00Z'}]};
const canceled={...remitted,currentStageId:'stage-12'};
assert.deepEqual(getUnifiedArchiveProcesses([noEvidence,financeOnly,recordedWithMissingRequirements,subsequentFinance,canceled],stages).map(t=>t.id),['subsequent-finance']);
assert.ok(!isProcessInNavigationGroup(noEvidence,stages,'completed'));
assert.ok(!isProcessInNavigationGroup({...remitted,currentStageStartedAt:'2026-11-11T12:00:00Z'},stages,'archive'));

assert.ok(!isProcessInNavigationGroup(recordedWithMissingRequirements,stages,'completed'));
assert.ok(!isProcessInNavigationGroup(recordedWithMissingRequirements,stages,'archive'));
assert.ok(!isProcessInNavigationGroup({...archive,pendings:[]},stages,'completed'));

const paymentRows=[
 row('finance-only-stage','finance'),row('flag-only','review',{hasPayment:true}),
 row('date-only','finance',{paymentDate:'2026-12-10'}),
 row('number-only','finance',{paymentProcessNumber:'123'}),
 row('both','review',{paymentDate:'2026-12-10',paymentProcessNumber:'123'}),
 row('canceled','stage-12',{paymentDate:'2026-12-10',paymentProcessNumber:'123'}),
];
assert.deepEqual(getProcessesInNavigationGroup(paymentRows,stages,'payments').map(t=>t.id),['both']);

const archiveTransition=row('archive-moved','archive',{history:[{id:'move',timestamp:'2026-11-09T08:00:00.000Z',user:'Operador',previousStageName:'Finalizado',newStageName:'Arquivo'}]});
assert.equal(isProcessInNavigationGroup(archiveTransition,stages,'archive'),false);
assert.equal(isProcessInNavigationGroup({...archiveTransition,pendings:[]},stages,'archive'),false);
assert.equal(isProcessInNavigationGroup({...archiveTransition,currentStageId:'review'},stages,'archive'),false);
