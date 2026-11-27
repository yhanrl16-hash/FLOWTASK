import type {ProcessTask,Stage} from '../types';
import {isTaskClosed} from './sla';

type Residence={ms:number|null;running:boolean;hasCompletedPassage:boolean;partial:boolean;hasRecord:boolean};
type Interval=[number,number];
const parse=(v:unknown)=>typeof v==='string'&&v.trim()?Date.parse(v):NaN;

/** Tempo real de permanência, distinto do SLA e do cronômetro local de trabalho.
 * Datas dos timers são a fonte histórica; elapsedMs pode representar outro
 * relógio ou estar desatualizado. Não inferir passagem pela ordem da etapa. */
export function stageResidence(task:Pick<ProcessTask,'currentStageId'|'currentStageStartedAt'|'timers'|'isArchived'|'archivedAt'|'completionRegistration'>,stageId:string,stages:Stage[],now:Date):Residence{
 const intervals:Interval[]=[];
 const clock=now.getTime();
 let partial=false,hasCompletedPassage=false,hasRecord=false,running=false;
 const current=stageId===task.currentStageId;
 const rows=(task.timers||[]).filter(t=>t.stageId===stageId&&t.status!=='cancelado');
 for(const timer of rows){
  hasRecord=true;
  if(!timer.endedAt){
   // A passagem atual é calculada uma única vez pelo início canônico.
   if(timer.status!=='em_andamento'||!current)partial=true;
   continue;
  }
  const start=parse(timer.startedAt),end=parse(timer.endedAt);
  if(!Number.isFinite(start)||!Number.isFinite(end)||end<start||end>clock||timer.status==='em_andamento'){
   partial=true;continue;
  }
  intervals.push([start,end]);hasCompletedPassage=true;
 }
 if(current){
  hasRecord=true;
  const start=parse(task.currentStageStartedAt);
  const terminal=isTaskClosed(stageId,stages)||task.completionRegistration?.stageId===stageId;
  // Não prolongar a contagem de processos encerrados ou arquivados.
  if(!terminal&&!task.isArchived){
   if(Number.isFinite(start)&&Number.isFinite(clock)&&start<=clock){
    intervals.push([start,clock]);running=true;
   }else partial=true;
  }else if(task.isArchived&&!terminal){
   const archived=parse(task.archivedAt);
   if(Number.isFinite(start)&&Number.isFinite(archived)&&archived>=start&&archived<=clock){
    intervals.push([start,archived]);hasCompletedPassage=true;
   }else if(!hasCompletedPassage)partial=true;
  }
 }
 // Unir intervalos sobrepostos (inclusive timers duplicados ou passagem atual
 // já parcialmente registrada) para nunca contar o mesmo instante duas vezes.
 intervals.sort((a,b)=>a[0]-b[0]||a[1]-b[1]);
 let ms:number|null=null;
 let last:Interval|undefined;
 for(const [start,end] of intervals){
  if(!last){last=[start,end];ms=0;}
  else if(start<=last[1])last[1]=Math.max(last[1],end);
  else{ms=(ms??0)+last[1]-last[0];last=[start,end];}
 }
 if(last)ms=(ms??0)+last[1]-last[0];
 return {ms,running,hasCompletedPassage,partial,hasRecord};
}
export function formatStageResidence(value:Residence):string{
 if(value.ms===null)return value.hasRecord?'Sem aferição':'Sem registro';
 const totalSeconds=Math.floor(value.ms/1000);
 const days=Math.floor(totalSeconds/86400),hours=Math.floor(totalSeconds%86400/3600),minutes=Math.floor(totalSeconds%3600/60),seconds=totalSeconds%60;
 return days?days+'d '+hours+'h '+minutes+'min':hours?hours+'h '+minutes+'min':minutes?minutes+'min '+seconds+'s':seconds+'s';
}
