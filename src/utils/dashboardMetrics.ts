import type {ProcessTask,Stage} from '../types';
import type {DashboardPeriodRange} from './dashboardPeriodRange';
import {isDashboardEventInRange} from './dashboardCounterScope';
import {isTaskClosed,isTaskSlaExempt,calculateProcessSLA,isTaskCanceled,isTaskCompletedOrFinal} from './sla';
import {inspectionDeadlineApplies} from './processCompletion';
import {normalizeIptuCalculationDay} from './administrativeCharges';
import {calculateWorkingMsBetween} from './slaWorkSchedule';
import {isApprovalSlaStage} from './approvalSlaStart';
import {correctionStage} from './correctionNavigation';

export function isOperationallyActive(task:ProcessTask,stages:Stage[]):boolean{
 return !task.isArchived&&!isTaskClosed(task.currentStageId,stages);
}
export function hasMeasuredSla(task:ProcessTask,stages:Stage[]):boolean{
 if(!isOperationallyActive(task,stages)||isTaskSlaExempt(task,stages)||!stages.some(s=>s.id===task.currentStageId))return false;
 const start=isApprovalSlaStage(task.currentStageId,stages)?task.approvalForwardedAt:task.currentStageStartedAt||task.processCalculationDate||task.openedAt;
 return Number.isFinite(Date.parse(start||''));
}
export function dashboardSlaBucket(task:ProcessTask,stages:Stage[],now:Date):string{
 if(!hasMeasuredSla(task,stages))return 'sem_sla';
 if(task.slaPause?.pausedAt&&Number.isFinite(Date.parse(task.slaPause.pausedAt)))return 'pausado';
 const sla=calculateProcessSLA(task,stages,now);
 return sla.status;
}
export function matchesDashboardSla(task:ProcessTask,stages:Stage[],now:Date,filter:string):boolean{
 const bucket=dashboardSlaBucket(task,stages,now);
 if(filter==='vencidos_24h'||filter==='vencidos_48h')return bucket==='prazo_vencido'&&calculateProcessSLA(task,stages,now).delayMs>=(filter==='vencidos_24h'?24:48)*3600000;
 return bucket===filter;
}
export function inspectionState(task:ProcessTask,stages:Stage[],now:Date):'dispensada'|'ausente'|'invalida'|'vencida'|'valida'{
 if(task.isArchived||!inspectionDeadlineApplies(task,stages))return 'dispensada';
 const raw=task.adminCancellationData?.inspectionPhotoDate;
 if(!raw)return 'ausente';
 const day=normalizeIptuCalculationDay(raw);
 const today=Date.UTC(now.getFullYear(),now.getMonth(),now.getDate());
 const photo=Date.parse(day+'T00:00:00Z');
 if(!Number.isFinite(photo)||photo>today)return 'invalida';
 return today-photo>=30*86400000?'vencida':'valida';
}
export function matchesDashboardStage(task:ProcessTask,stages:Stage[],filter:string,now:Date):boolean{
 const stage=stages.find(s=>s.id===task.currentStageId);
 const name=(stage?.name||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').trim().toLowerCase();
 if(filter==='__conferencia')return task.currentStageId==='stage-2'||/^(em conferencia|conferencia(?: tecnica)?|em revisao|revisao tecnica)$/.test(name);
 if(filter==='__pagamento_andamento')return task.currentStageId==='stage-9'||/^(em pagamento|pagamento em andamento|remessa bancaria)$/.test(name);
 if(filter==='__cancelados')return isTaskCanceled(task.currentStageId,stages);
 if(filter==='__vistoria_vencida')return inspectionState(task,stages,now)==='vencida';
 if(filter==='__vistoria_pendente')return ['ausente','invalida'].includes(inspectionState(task,stages,now));
 if(filter==='__sem_etapa')return !stages.some(s=>s.id===task.currentStageId);
 return task.currentStageId===filter;
}
export function hasRepeatedStage(task:ProcessTask):boolean{
 const seen=new Set<string>(),timerIds=new Set<string>();
 for(const timer of task.timers||[]){
  if(!timer.stageId||(timer.id&&timerIds.has(timer.id)))continue;
  if(timer.id)timerIds.add(timer.id);
  if(seen.has(timer.stageId))return true;
  seen.add(timer.stageId);
 }
 return false;
}
/** Retrabalho é um encaminhamento real para correção, não uma visita
 * repetida a qualquer etapa. O retorno à reconferência, isoladamente,
 * não comprova que houve correção. Cada processo conta uma única vez. */
export function hasCorrectionRework(task:ProcessTask,stages:readonly Stage[],now:Date,range?:DashboardPeriodRange):boolean{
 const normalize=(name:string|undefined)=>(name||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').trim().toLowerCase();
 const correction=(name:string|undefined)=>{const kind=correctionStage(name||'');return kind==='waiting'||kind==='working';};
 const valid=(at:string|undefined)=>{const time=Date.parse(at||'');return range?isDashboardEventInRange(at,range,now):Number.isFinite(time)&&time<=now.getTime();};
 const directed=(previous:string|undefined,next:string|undefined)=>Boolean(normalize(previous)&&normalize(previous)!==normalize(next)&&correction(next));
 if((task.history||[]).some(h=>valid(h.timestamp)&&directed(h.previousStageName,h.newStageName)))return true;
 // Compatibilidade com registros antigos que preservaram a movimentação
 // no timer, inclusive quando a etapa foi posteriormente renomeada.
 return (task.timers||[]).some(timer=>{
  if(timer.status==='cancelado'||!valid(timer.startedAt))return false;
  const name=timer.stageName?.trim()||stages.find(s=>s.id===timer.stageId)?.name;
  return directed(timer.previousStageName,name);
 });
}
export function isStalled(task:ProcessTask,stages:Stage[],now:Date,hours:number):boolean{
 if(!isOperationallyActive(task,stages))return false;
 const dates=[task.currentStageStartedAt,...(task.history||[]).map(h=>h.timestamp)].map(d=>Date.parse(d)).filter(d=>Number.isFinite(d)&&d<=now.getTime());
 return dates.length>0&&calculateWorkingMsBetween(new Date(Math.max(...dates)),now)>=hours*3600000;
}
export function completionDuration(task:ProcessTask):number|null{
 const a=Date.parse(task.openedAt),b=Date.parse(task.completionRegistration?.registeredAt||'');
 return Number.isFinite(a)&&Number.isFinite(b)&&b>=a?b-a:null;
}
/** Ciclo total em tempo corrido, a partir de datas efetivas; não confundir com SLA. */
export function summarizeCompletionWork(tasks:readonly ProcessTask[],stages:Stage[],now:Date){
 const rows:{task:ProcessTask;durationMs:number;completedAt:string}[]=[];
 const seen=new Set<string>();
 let unmeasured=0;
 for(const task of tasks){
  if(seen.has(task.id))continue;
  seen.add(task.id);
  if(isTaskCanceled(task.currentStageId,stages)||(!task.isArchived&&!isTaskCompletedOrFinal(task.currentStageId,stages)))continue;
  const durationMs=completionDuration(task),completedAt=task.completionRegistration?.registeredAt||'';
  if(durationMs===null||Date.parse(completedAt)>now.getTime()){unmeasured++;continue;}
  rows.push({task,durationMs,completedAt});
 }
 rows.sort((a,b)=>Date.parse(b.completedAt)-Date.parse(a.completedAt));
 const totalMs=rows.reduce((sum,row)=>sum+row.durationMs,0);
 return {rows,unmeasured,count:rows.length,averageMs:rows.length?totalMs/rows.length:null,minMs:rows.length?rows.reduce((min,r)=>Math.min(min,r.durationMs),Infinity):null,maxMs:rows.length?rows.reduce((max,r)=>Math.max(max,r.durationMs),0):null};
}
export function openingBuckets(tasks:ProcessTask[],now:Date,period:'week'|'month'|'year'){
 const day=new Date(now.getFullYear(),now.getMonth(),now.getDate());
 const count=period==='week'?7:period==='month'?30:12;
 return Array.from({length:count},(_,i)=>{
  const begin=period==='year'?new Date(day.getFullYear(),day.getMonth()-count+1+i,1):new Date(day.getFullYear(),day.getMonth(),day.getDate()-count+1+i);
  const end=period==='year'?new Date(begin.getFullYear(),begin.getMonth()+1,1):new Date(begin.getFullYear(),begin.getMonth(),begin.getDate()+1);
  const value=tasks.filter(t=>{const d=Date.parse(t.openedAt);return Number.isFinite(d)&&d>=begin.getTime()&&d<end.getTime()&&d<=now.getTime();}).length;
  return {label:period==='year'?begin.toLocaleDateString('pt-BR',{month:'short',year:'2-digit'}):begin.toLocaleDateString('pt-BR',{day:'2-digit',month:'2-digit'}),value};
 });
}
