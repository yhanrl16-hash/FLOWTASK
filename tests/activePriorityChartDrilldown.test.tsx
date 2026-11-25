import assert from 'node:assert/strict';
import React from 'react';
import {renderToStaticMarkup} from 'react-dom/server';
import {readFileSync} from 'node:fs';
import type {ProcessTask,Stage} from '../src/types';
import {isOpenPriorityProcess,resolveProcessPriority,resolveAutomaticProcessPriority} from '../src/utils/processPriority';
import {buildReportOperationalMetrics,reportPeriodTasks} from '../src/utils/reportOperationalMetrics';
import {OperationalCharts} from '../src/components/OperationalCharts';

const now=new Date('2026-11-23T12:00:00Z');
const stages=[
 {id:'review',name:'Em Conferência',order:1},
 {id:'approval',name:'Aguardando aprovação',order:2,isApprovalStage:true},
 {id:'payment',name:'Programação Financeira',order:7,isPaymentStage:true},
 {id:'done',name:'Concluído',order:2,isFinal:true},
 {id:'closed-name',name:'Finalizado',order:3},
 {id:'archive-name',name:'Arquivado',order:4},
 {id:'cancel',name:'Cancelado',order:5,isCanceled:true},
 {id:'forwarding',name:'Encaminhado para Arquivo',order:6},
] as Stage[];
const task=(id:string,props:Partial<ProcessTask>={}):ProcessTask=>({
 id,processNumber:id,category:'Distrato Unilateral',currentStageId:'review',
 priority:'urgente',openedAt:'2026-11-22T10:00:00Z',
 currentStageStartedAt:'2026-11-22T10:00:00Z',
 currentAssignee:'Conferente',clientName:'Titular '+id,
 timers:[],approvals:[],history:[],...props,
} as ProcessTask);
const activeUrgent=task('AT-1',{paymentDate:'2026-11-24',priority:'baixa'});
const manuallyLow=task('AT-2',{priority:'urgente',priorityOverride:'baixa',paymentDate:'2026-11-24'});
const archived=task('AR-1',{isArchived:true,priority:'urgente',paymentDate:'2026-11-24'});
const final=task('FI-1',{currentStageId:'done',priorityOverride:'urgente'});
const finalByName=task('FI-2',{currentStageId:'closed-name'});
const archivedByName=task('AR-2',{currentStageId:'archive-name'});
const canceled=task('CA-1',{currentStageId:'cancel'});
const completion=task('CO-1',{completionRegistration:{
 registeredAt:'2026-11-23T11:00:00Z',registeredBy:'Conferente',registeredById:'u1',stageId:'review',
}});
const forwardedNotClosed=task('EN-1',{currentStageId:'forwarding',priorityOverride:'alta',paymentDate:'2026-11-25'});
const awaiting=task('AP-1',{currentStageId:'approval',priorityOverride:'urgente'});
const payment=task('PG-1',{currentStageId:'payment',priorityOverride:'urgente'});
const unknown=task('ET-1',{currentStageId:'unknown',priorityOverride:'alta'});
const older=task('OLD-1',{openedAt:'2026-10-05T10:00:00Z',priorityOverride:'normal'});

for(const closed of [archived,final,finalByName,archivedByName,canceled,completion]){
 assert.equal(isOpenPriorityProcess(closed,stages),false,'Não contar '+closed.id);
 assert.equal(resolveAutomaticProcessPriority(closed,stages,now).source,null);
 assert.equal(resolveProcessPriority(closed,stages,now).overridden,false);
}
assert.equal(isOpenPriorityProcess(forwardedNotClosed,stages),true,
 'Encaminhamento sem confirmação de arquivo/conclusão permanece ativo');
assert.equal(resolveProcessPriority(activeUrgent,stages,now).level,'urgente',
 'A prioridade é recalculada pela primeira data de pagamento');
assert.equal(resolveProcessPriority(manuallyLow,stages,now).level,'baixa',
 'A escolha manual continua válida somente enquanto ativo');

const all=[activeUrgent,manuallyLow,archived,final,finalByName,archivedByName,canceled,completion,forwardedNotClosed,awaiting,payment,unknown,older];
const metrics=buildReportOperationalMetrics(all,stages,now);
const rows=Object.fromEntries(metrics.priorityRows);
assert.deepEqual(rows,{urgente:1,baixa:1,normal:1});
assert.equal(metrics.priorityProcessRows.length,3);
assert.equal(metrics.activeStageRows.reduce((sum,row)=>sum+row.current,0),6,
 'O gráfico de etapas mantém os processos ativos de aprovação e pagamento');
assert.equal(metrics.activeStageRows.find(row=>row.id==='done')?.current,0);
assert.equal(metrics.activeStageRows.find(row=>row.id==='archive-name')?.current,0);
assert.equal(metrics.stageRows.find(row=>row.id==='done')?.current,1,
 'A base histórica dos outros indicadores continua preservada');
assert.equal(metrics.activeStageRows.find(row=>row.id==='review')?.current,3);
assert.equal(metrics.activeStageRows.find(row=>row.id==='forwarding')?.current,1);
assert.deepEqual(metrics.priorityProcessRows.map(row=>row.task.id).sort(),
 ['AT-1','AT-2','OLD-1'].sort());
assert.equal(metrics.priorityRows.reduce((sum,[,count])=>sum+count,0),3);
assert.equal(metrics.total,13,'Outros indicadores do histórico continuam inalterados');
const recent=buildReportOperationalMetrics(reportPeriodTasks(all,now,'7'),stages,now);
assert.equal(recent.priorityProcessRows.length,2,'Aplicar também o período de abertura');
const legacyStages=stages.map(stage=>({...stage,isApprovalStage:false}));
assert.equal(buildReportOperationalMetrics(all,legacyStages,now).priorityProcessRows.length,3,
 'Reconhecer etapa legada pelo nome quando faltam marcadores');
assert.equal(buildReportOperationalMetrics(all,stages.filter(stage=>stage.id!=='approval'),now).priorityProcessRows.length,0,
 'Sem limite de aprovação identificável o gráfico não presume etapas anteriores');
const html=renderToStaticMarkup(<OperationalCharts metrics={metrics} onOpenTask={()=>{}}/>);
assert.match(html,/Gráfico de rosca com 3 processos/);
assert.match(html,/Somente etapas anteriores à aprovação/);
assert.doesNotMatch(html,/AP-1|PG-1|EN-1|ET-1/);
assert.match(html,/Somente processos em andamento · sem finalizados, concluídos ou arquivados/,
 'O gráfico de etapas explicita o recorte de processos ativos');
assert.doesNotMatch(html,/Concluído<\/span>|Arquivado<\/span>|Finalizado<\/span>/,
 'Etapas encerradas não aparecem como barras de volume');
assert.match(html,/AT-1/);
assert.doesNotMatch(html,/FI-1|AR-1|FI-2|AR-2|CA-1|CO-1/);
assert.match(html,/data-priority-level="urgente"/);
assert.match(html,/aria-pressed="true"/);
assert.match(html,/Clique para abrir/);
assert.match(html,/max-h-52/,'Lista compacta e rolável elimina área vazia');
assert.match(html,/h-32 w-32/,'Gráfico de rosca dimensionado para painel compacto');
const reports=readFileSync('src/components/ReportsView.tsx','utf8');
const app=readFileSync('src/App.tsx','utf8');
const listing=readFileSync('src/components/ProcessListView.tsx','utf8');
assert.match(reports,/<OperationalCharts metrics=\{controlMetrics\} onOpenTask=\{onOpenTask\}\/>/);
assert.match(app,/<ReportsView tasks=\{tasks\} stages=\{stages\} users=\{users\} now=\{now\} onOpenTask=/);
assert.match(listing,/filterPriority && \(!isOpenPriorityProcess\(task,stages\)/,
 'Filtro por prioridade também exclui etapas encerradas');
assert.match(listing,/if\(!isOpenPriorityProcess\(task,stages\)\)return <span/,
 'Badge da tabela não deve classificar processos encerrados como baixa prioridade');
assert.match(listing,/Sem prioridade ativa/);
const empty=renderToStaticMarkup(<OperationalCharts
 metrics={buildReportOperationalMetrics([archived,final,canceled],stages,now)}
 onOpenTask={()=>{}}/>);
assert.match(empty,/Nenhum processo em etapa anterior à aprovação no período/);
assert.match(empty,/Gráfico de rosca sem registros/);
assert.doesNotMatch(empty,/Concluído<\/span>|Cancelado<\/span>/,
 'Gráfico de etapas não deve apresentar barras finais quando não há ativos');
assert.ok(!empty.includes('NaN')&&!empty.includes('Infinity'));
console.log('Gráfico interativo de prioridades: somente processos ativos, cálculo automático/manual, período e abertura de processo OK.');
