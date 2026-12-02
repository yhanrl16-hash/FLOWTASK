import type {ProcessTask,Stage} from '../types';
import {dashboardSlaBucket,isOperationallyActive} from './dashboardMetrics';
export const OPERATIONS_TYPES=[
 {id:'Distrato Unilateral',label:'Cancelamento Administrativo Unilateral'},
 {id:'Distrato Bilateral',label:'Cancelamento Administrativo Bilateral'},
 {id:'Acordo Jurídico',label:'Acordo Judicial'}
] as const;
export type OperationsCategory='all'|typeof OPERATIONS_TYPES[number]['id'];
export type OperationsPeriod='today'|'week'|'month'|'year';
export const OPERATIONS_PERIODS=[{id:'today',label:'Hoje'},{id:'week',label:'Esta semana'},{id:'month',label:'Este mês'},{id:'year',label:'Este ano'}] as const;
export const processTypeLabel=(category:string)=>OPERATIONS_TYPES.find(t=>t.id===category)?.label??category;
export function operationsPeriodStart(now:Date,period:OperationsPeriod){
 const y=now.getFullYear(),m=now.getMonth(),d=now.getDate();
 if(period==='year')return new Date(y,0,1);
 if(period==='month')return new Date(y,m,1);
 if(period==='week')return new Date(y,m,d-((now.getDay()+6)%7));
 return new Date(y,m,d);
}
export function operationsTrend(tasks:readonly ProcessTask[],now:Date,period:OperationsPeriod){
 const start=operationsPeriodStart(now,period);
 const rows:{label:string;start:number;end:number;entries:number;completed:number}[]=[];
 let cursor=start;
 while(cursor.getTime()<=now.getTime()){
  const next=period==='year'?new Date(cursor.getFullYear(),cursor.getMonth()+1,1):period==='today'?new Date(cursor.getFullYear(),cursor.getMonth(),cursor.getDate(),cursor.getHours()+1):new Date(cursor.getFullYear(),cursor.getMonth(),cursor.getDate()+1);
  if(next.getTime()<=cursor.getTime()||rows.length>=366)break;
  const label=period==='year'?cursor.toLocaleDateString('pt-BR',{month:'short'}):period==='today'?String(cursor.getHours()).padStart(2,'0')+'h':cursor.toLocaleDateString('pt-BR',{day:'2-digit',month:'2-digit'});
  rows.push({label,start:cursor.getTime(),end:next.getTime(),entries:0,completed:0});cursor=next;
 }
 for(const task of tasks){
  const opened=Date.parse(task.openedAt||''),closed=Date.parse(task.completionRegistration?.registeredAt||'');
  if(Number.isFinite(opened)&&opened<=now.getTime()){const bucket=rows.find(r=>opened>=r.start&&opened<r.end);if(bucket)bucket.entries++;}
  if(Number.isFinite(closed)&&closed<=now.getTime()){const bucket=rows.find(r=>closed>=r.start&&closed<r.end);if(bucket)bucket.completed++;}
 }
 return rows;
}
export function operationsStageVolume(tasks:readonly ProcessTask[],stages:Stage[]){
 const active=tasks.filter(t=>isOperationallyActive(t,stages));
 return [...stages].sort((a,b)=>a.order-b.order).map(stage=>({stage,count:active.filter(t=>t.currentStageId===stage.id).length})).filter(row=>row.count>0);
}
export function operationsSlaHealth(tasks:readonly ProcessTask[],stages:Stage[],now:Date){
 const buckets=tasks.map(t=>dashboardSlaBucket(t,stages,now));
 const measured=buckets.filter(b=>b!=='sem_sla'&&b!=='pausado').length;
 const overdue=buckets.filter(b=>b==='prazo_vencido').length;
 return {measured,overdue,onTime:measured-overdue,percent:measured?(measured-overdue)/measured*100:null,paused:buckets.filter(b=>b==='pausado').length};
}
