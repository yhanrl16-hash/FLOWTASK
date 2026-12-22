import {hasCorrectionRework,completionDuration,isOperationallyActive,dashboardSlaBucket} from './dashboardMetrics';
import type {ProcessTask,Stage} from '../types';
import type {DashboardPeriodRange} from './dashboardPeriodRange';
import {isDashboardEventInRange} from './dashboardCounterScope';
import {calculateProcessSLA,isTaskClosed,isTaskSlaExempt,isStageSlaEnabled,isStageAfterApproval} from './sla';
import {isOpenPriorityProcess,resolveProcessPriority} from './processPriority';

const duration=(start:unknown,end:unknown):number|null=>{
 const a=typeof start==='string'?Date.parse(start):NaN;
 const b=typeof end==='string'?Date.parse(end):NaN;
 return Number.isFinite(a)&&Number.isFinite(b)&&b>=a?b-a:null;
};
const average=(items:number[]):number|null=>items.length?items.reduce((a,b)=>a+b,0)/items.length:null;
const median=(items:number[]):number|null=>{
 if(!items.length)return null;
 const values=[...items].sort((a,b)=>a-b),mid=Math.floor(values.length/2);
 return values.length%2?values[mid]:(values[mid-1]+values[mid])/2;
};
export type ReportPeriod='all'|'7'|'30'|'90';
export function reportPeriodTasks(tasks:readonly ProcessTask[],now:Date,period:ReportPeriod):ProcessTask[]{
 if(period==='all')return [...tasks];
 const start=now.getTime()-Number(period)*86400000;
 return tasks.filter(t=>{
  const opened=Date.parse(t.openedAt);
  return Number.isFinite(opened)&&opened>=start&&opened<=now.getTime();
 });
}
export function buildReportOperationalMetrics(tasks:readonly ProcessTask[],stages:readonly Stage[],now:Date,includeLiveSla=true,range?:DashboardPeriodRange){
 const stageMap=new Map(stages.map(s=>[s.id,s]));
 const configuredApprovalStages=stages.filter(stage=>stage.isApprovalStage||
  stage.sidebarGroup==='approvals'||stage.sidebarGroups?.includes('approvals'));
 const approvalStages=configuredApprovalStages.length?configuredApprovalStages:
  stages.filter(stage=>/^(?:(?:aguardando|em)\s+)?aprova[çc][ãa]o\b/i.test(stage.name.trim()));
 const firstApprovalOrder=Math.min(...approvalStages.map(stage=>stage.order).filter(Number.isFinite));
 const pending=tasks.filter(t=>isOperationallyActive(t,[...stages]));
 const closed=tasks.filter(t=>!isOperationallyActive(t,[...stages]));
 const durations:number[]=[];
 const stageTimes=new Map<string,number[]>();
 const stageCounts=new Map<string,number>();
 const activeStageCounts=new Map<string,number>();
 const priorityCounts=new Map<string,number>();
 const priorityProcessRows:{task:ProcessTask;priority:string;reason:string;stageName:string}[]=[];
 const completedProcessDurations:number[]=[];
 let measuredSla=0,withinSla=0,reworkCount=0;
 const aged:{id:string;processNumber:string;stage:string;assignee:string;durationMs:number;status:string}[]=[];
 for(const task of tasks){
  stageCounts.set(task.currentStageId,(stageCounts.get(task.currentStageId)||0)+1);
  const currentStage=stageMap.get(task.currentStageId);
  const active=isOpenPriorityProcess(task,stages);
  if(active)activeStageCounts.set(task.currentStageId,(activeStageCounts.get(task.currentStageId)||0)+1);
  // A rosca e sua lista usam o mesmo recorte anterior à primeira aprovação.
  if(active&&currentStage&&Number.isFinite(firstApprovalOrder)&&currentStage.order<firstApprovalOrder&&
   !currentStage.isPaymentStage&&currentStage.sidebarGroup!=='payments'&&!currentStage.sidebarGroups?.includes('payments')){
   const classification=resolveProcessPriority(task,[...stages],now);
   priorityCounts.set(classification.level,(priorityCounts.get(classification.level)||0)+1);
   priorityProcessRows.push({task,priority:classification.level,reason:classification.reason,
    stageName:currentStage.name});
  }
  if(task.completionRegistration?.registeredAt&&(!range||range.kind==='all'||isDashboardEventInRange(task.completionRegistration.registeredAt,range,now))){
   const span=completionDuration(task);
   if(span!==null)completedProcessDurations.push(span);
  }
  const reworked=hasCorrectionRework(task,stages,now,range);
  for(const timer of task.timers||[]){
   if(!timer.endedAt||timer.status==='em_andamento'||timer.status==='cancelado'||(range&&range.kind!=='all'&&!isDashboardEventInRange(timer.endedAt,range,now)))continue;
   const ms=duration(timer.startedAt,timer.endedAt);
   if(ms===null)continue;
   durations.push(ms);
   stageTimes.set(timer.stageId,[...(stageTimes.get(timer.stageId)||[]),ms]);
   const stage=stageMap.get(timer.stageId);
   // Conformidade somente de passagens já aferidas e com SLA configurado.
   if(stage&&isStageSlaEnabled(stage.id,[...stages])&&!isStageAfterApproval(stage.id,[...stages])&&
    (timer.status==='concluido_no_prazo'||timer.status==='concluido_com_atraso')){
    measuredSla++;
    if(timer.status==='concluido_no_prazo')withinSla++;
   }
  }
  if(reworked)reworkCount++;
  if(includeLiveSla&&isOperationallyActive(task,[...stages])){
   const ms=duration(task.currentStageStartedAt,now.toISOString());
   if(ms!==null){
    const bucket=dashboardSlaBucket(task,[...stages],now);
    const sla=bucket==='sem_sla'?'Sem SLA':calculateProcessSLA(task,[...stages],now).statusLabel;
    aged.push({id:task.id,processNumber:task.processNumber,stage:stageMap.get(task.currentStageId)?.name||'Etapa não localizada',
      assignee:task.currentAssignee||'Não informado',durationMs:ms,status:sla});
   }
  }
 }
 return {
  total:tasks.length,closed:closed.length,pending:pending.length,
  averageCompletedStageMs:average(durations),medianCompletedStageMs:median(durations),
  completedStageSamples:durations.length,
  averageCompletionMs:average(completedProcessDurations),completionSamples:completedProcessDurations.length,
  measuredSla,withinSla,slaCompliancePercent:measuredSla?withinSla/measuredSla*100:null,
  reworkCount,
  // Volume de todas as etapas com processos ativos.
  activeStageRows:stages.map(stage=>({id:stage.id,name:stage.name,
   current:activeStageCounts.get(stage.id)||0,
   averageMs:null as number|null,
  })).sort((a,b)=>b.current-a.current),
  stageRows:stages.map(stage=>({id:stage.id,name:stage.name,
   current:stageCounts.get(stage.id)||0,
   passages:stageTimes.get(stage.id)?.length||0,
   averageMs:average(stageTimes.get(stage.id)||[]),
   medianMs:median(stageTimes.get(stage.id)||[]),
  })).sort((a,b)=>b.current-a.current||(b.averageMs??0)-(a.averageMs??0)),
  priorityRows:[...priorityCounts.entries()].sort((a,b)=>b[1]-a[1]),
  priorityProcessRows:priorityProcessRows.sort((a,b)=>{
   const order=['urgente','alta','normal','baixa'];
   return order.indexOf(a.priority)-order.indexOf(b.priority)||
    a.task.processNumber.localeCompare(b.task.processNumber,'pt-BR');
  }),
  oldestPending:aged.sort((a,b)=>b.durationMs-a.durationMs).slice(0,8),
 };
}
export function formatReportElapsed(ms:number|null):string{
 if(ms===null||!Number.isFinite(ms))return 'Sem registros';
 const hours=ms/3600000;
 return hours>=24?(hours/24).toLocaleString('pt-BR',{maximumFractionDigits:1})+' dias':
  hours.toLocaleString('pt-BR',{maximumFractionDigits:1})+' h';
}
