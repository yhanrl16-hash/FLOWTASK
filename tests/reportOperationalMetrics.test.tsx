import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import type {ProcessTask,Stage} from '../src/types';
import {buildReportOperationalMetrics,formatReportElapsed,reportPeriodTasks} from '../src/utils/reportOperationalMetrics';

const stages=[
 {id:'a',name:'Conferência',order:1,countsSla:true},
 {id:'b',name:'Aprovação',order:2,isApprovalStage:true,countsSla:true},
 {id:'c',name:'Assinatura',order:3,countsSla:false},
] as Stage[];
const stamp=(hours:number)=>new Date(Date.UTC(2026,10,13,12)+hours*3600000).toISOString();
const task=(id:string,extras:Partial<ProcessTask>={}):ProcessTask=>({
 id,processNumber:id,openedAt:stamp(-96),currentStageId:'b',
 currentStageStartedAt:stamp(-12),priority:'alta',currentAssignee:'Responsável',
 timers:[],approvals:[],history:[],...extras,
} as unknown as ProcessTask);
const tasks=[
 task('p1',{priority:'baixa',timers:[
  {id:'a1',stageId:'a',startedAt:stamp(-48),endedAt:stamp(-24),status:'concluido_no_prazo',elapsedMs:86400000},
  {id:'a2',stageId:'a',startedAt:stamp(-24),endedAt:stamp(-12),status:'concluido_com_atraso',elapsedMs:43200000},
  {id:'b1',stageId:'b',startedAt:stamp(-12),status:'em_andamento',elapsedMs:0},
 ] as ProcessTask['timers']}),
 task('p2',{currentStageId:'c',priority:'alta',completionRegistration:{registeredAt:stamp(-2),registeredBy:'A',registeredById:'a',stageId:'c'},timers:[
  {id:'a3',stageId:'a',startedAt:stamp(-60),endedAt:stamp(-36),status:'concluido_no_prazo',elapsedMs:86400000},
  {id:'c1',stageId:'c',startedAt:stamp(-36),endedAt:stamp(-12),status:'concluido_sem_afericao',elapsedMs:86400000},
 ] as ProcessTask['timers']}),
 task('p3',{openedAt:'',currentStageId:'a',priority:'urgente',timers:[
  {id:'bad',stageId:'a',startedAt:'',endedAt:stamp(-1),status:'concluido_no_prazo',elapsedMs:100},
 ] as ProcessTask['timers']}),
];
const now=new Date(stamp(0));
const values=buildReportOperationalMetrics(tasks,stages,now);
assert.equal(values.total,3);
assert.equal(values.completedStageSamples,4,'Somente timers encerrados com datas válidas');
assert.equal(values.averageCompletedStageMs,21*3600000,'Tempo observado não deve usar elapsedMs legado');
assert.equal(values.medianCompletedStageMs,24*3600000);
assert.equal(values.measuredSla,3,'Aferição não inclui etapa sem SLA');
assert.equal(values.withinSla,2);
assert.equal(values.slaCompliancePercent,2/3*100);
assert.equal(values.reworkCount,0,'Repetir conferência não é retrabalho');
const correctionMove={id:'correction-1',timestamp:stamp(-3),user:'Teste',previousStageName:'Conferência',newStageName:'Aguardando Correção',reason:'Teste'};
const corrected={...tasks[0],history:[correctionMove,{...correctionMove,id:'correction-2'}]};
assert.equal(buildReportOperationalMetrics([corrected,tasks[1]],stages,now).reworkCount,1,'Contar processo, não movimentos');

assert.equal(values.completionSamples,1);
assert.equal(values.averageCompletionMs,94*3600000);
assert.equal(values.closed,0,'Registro de conclusão não implica encerramento se a etapa não é final');
assert.deepEqual(Object.fromEntries(values.priorityRows),{normal:1},
 'Indicador usa prioridade recalculada, não valor estático; conclusão confirmada fora de etapa final fica fora do gráfico');
assert.deepEqual(values.priorityProcessRows.map(row=>row.task.id),['p3']);
assert.equal(values.priorityProcessRows.length,values.priorityRows.reduce((total,[,count])=>total+count,0));
assert.equal(values.oldestPending.length,3);
assert.ok(values.oldestPending.every(item=>item.durationMs===12*3600000),'Permanência usa início da etapa e não abertura do processo');
assert.equal(formatReportElapsed(null),'Sem registros','Nunca inventar média quando não há amostra');
assert.equal(reportPeriodTasks(tasks,now,'7').length,2);
assert.equal(reportPeriodTasks(tasks,now,'all').length,3);
assert.equal(reportPeriodTasks(tasks,now,'30').length,2);
assert.equal(buildReportOperationalMetrics([],stages,now).slaCompliancePercent,null);
const source=readFileSync('src/components/ReportsView.tsx','utf8');
assert.ok(source.includes('Painel de Controle Operacional'));
assert.ok(source.includes('Filtrar indicadores operacionais por período de abertura'));
assert.ok(source.includes('controlMetrics.oldestPending.map'));
assert.ok(source.includes('controlMetrics.stageRows.map'));
assert.ok(source.includes('controlMetrics.slaCompliancePercent===null'));
assert.ok(source.includes('O filtro considera a data de abertura do processo'));
assert.ok(source.includes('Indicadores operacionais - histórico completo'),'PDF deve apresentar os KPIs também');
assert.ok(source.includes('formatReportElapsed(controlMetrics.averageCompletedStageMs)'),'PDF deve usar mesma fonte canônica do painel');
assert.ok(source.includes('controlMetrics.slaCompliancePercent===null'),'PDF não deve inventar taxa de conformidade');
console.log('Relatórios: SLA aferido, médias, mediana, retrabalho, períodos, gargalos e dados ausentes OK.');
