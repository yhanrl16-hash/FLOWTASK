import type { ProcessTask } from '../types';
import type { DashboardPeriodRange } from './dashboardPeriodRange';

export function isDashboardEventInRange(value: string | undefined, range: DashboardPeriodRange, now: Date): boolean {
 const stamp=Date.parse(value||'');
 if(!Number.isFinite(stamp)||stamp>now.getTime())return false;
 return range.kind==='all'||(range.kind==='range'&&stamp>=range.startMs&&stamp<range.endExclusiveMs);
}

function eventDates(task: ProcessTask): (string|undefined)[] {
 return [task.openedAt,task.currentStageStartedAt,task.approvalForwardedAt,
  task.approvalEffectiveRegistration?.approvedAt,task.completionRegistration?.registeredAt,
  ...(task.history||[]).map(entry=>entry.timestamp),
  ...(task.approvals||[]).map(entry=>entry.decidedAt),
  ...(task.timers||[]).filter(timer=>timer.status!=='cancelado').flatMap(timer=>[timer.startedAt,timer.endedAt])];
}

/** Cadastro é evento. Estoque é a situação ATUAL dos processos com registro
 * no período ou ainda ativos, já existentes antes do fim. Não é reconstrução
 * retroativa de etapa/SLA; ativos sem data comprovada permanecem visíveis. */
export function dashboardCounterScope(tasks: ProcessTask[], range: DashboardPeriodRange, now: Date, isActive: (task: ProcessTask)=>boolean) {
 if(range.kind==='all')return {registered:tasks,stock:tasks,undatedActive:0};
 if(range.kind==='invalid')return {registered:[],stock:[],undatedActive:0};
 const registered:ProcessTask[]=[],stock:ProcessTask[]=[];
 let undatedActive=0;
 const seen=new Set<string>();
 const end=Math.min(now.getTime(),range.endExclusiveMs-1);
 for(const task of tasks){
  if(seen.has(task.id))continue;
  seen.add(task.id);
  if(isDashboardEventInRange(task.openedAt,range,now))registered.push(task);
  const dates=eventDates(task);
  const hasEvent=dates.some(date=>isDashboardEventInRange(date,range,now));
  if(hasEvent){stock.push(task);continue;}
  if(range.startMs>end||!isActive(task))continue;
  const valid=dates.map(date=>Date.parse(date||'')).filter(Number.isFinite);
  if(valid.some(date=>date<=end))stock.push(task);
  else if(!valid.length){stock.push(task);undatedActive++;}
 }
 return {registered,stock,undatedActive};
}
