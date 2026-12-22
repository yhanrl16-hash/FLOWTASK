import type {ProcessTask} from '../types';
import type {DashboardPeriodRange} from './dashboardPeriodRange';
import {hasApprovalForwardingDateTime} from './approvalSlaStart';

/** O registro de encaminhamento usa o horário de Brasília (mesmo fuso da auditoria). */
const timezone='America/Sao_Paulo';
const formatter=new Intl.DateTimeFormat('en-CA',{timeZone:timezone,year:'numeric',month:'2-digit',day:'2-digit'});
const dayKey=(date:Date):string=>{
 const parts=formatter.formatToParts(date);
 const get=(type:string)=>parts.find(part=>part.type===type)?.value||'';
 return get('year')+'-'+get('month')+'-'+get('day');
};
const displayDay=(key:string)=>key.slice(8,10)+'/'+key.slice(5,7)+'/'+key.slice(0,4);
type Day={day:string;label:string;count:number;tasks:ProcessTask[]};

/** Fonte única: última data/hora real de encaminhamento informada no processo.
 * Não deduzir envio a partir de etapa, aprovação, entrada ou movimentação.
 * Cada processo conta uma vez na data registrada, independentemente da etapa atual.
 * Não reconstruímos rodadas anteriores cujo campo foi limpo/substituído. */
export function dashboardApprovalForwardings(tasks:readonly ProcessTask[],now:Date,requestedMonth='',range?:DashboardPeriodRange){
 const today=dayKey(now),currentMonth=today.slice(0,7);
 const month=/^(?:19|20|21)\d{2}-(?:0[1-9]|1[0-2])$/.test(requestedMonth)&&requestedMonth<=currentMonth?requestedMonth:currentMonth;
 const unique=new Map<string,{task:ProcessTask;time:number}>();
 for(const task of tasks){
  if(!task.id||!hasApprovalForwardingDateTime(task))continue;
  const time=Date.parse(task.approvalForwardedAt!);
  if(time>now.getTime())continue;
  const previous=unique.get(task.id);
  if(!previous||time>previous.time)unique.set(task.id,{task,time});
 }
 const byDay=new Map<string,ProcessTask[]>();
 const periodTasks:ProcessTask[]=[];
 for(const {task,time} of unique.values()){
  if(range&&(range.kind==='invalid'||(range.kind==='range'&&(time<range.startMs||time>=range.endExclusiveMs))))continue;
  periodTasks.push(task);
  const day=dayKey(new Date(time)),list=byDay.get(day)??[];
  list.push(task);byDay.set(day,list);
 }
 const row=(day:string):Day=>{
  const list=byDay.get(day)??[];
  return {day,label:displayDay(day),count:list.length,tasks:list};
 };
 const [year,monthNumber]=month.split('-').map(Number);
 const dayCount=new Date(Date.UTC(year,monthNumber,0)).getUTCDate();
 const days=Array.from({length:dayCount},(_,index)=>month+'-'+String(index+1).padStart(2,'0'))
  .filter(day=>day<=today).map(row);
 return {month,currentMonth,today:row(today),days,periodTasks,timezone,source:'approvalForwardedAt' as const};
}
