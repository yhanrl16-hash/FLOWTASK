import type {ProcessTask} from '../types';
import {operationsPeriodStart,type OperationsPeriod} from './operationsCenter';
export type TrendFilter={mode:OperationsPeriod|'customMonth'|'customYear'|'range';month:string;year:string;from:string;to:string};
const day=(d:Date)=>[d.getFullYear(),String(d.getMonth()+1).padStart(2,'0'),String(d.getDate()).padStart(2,'0')].join('-');
const parseDay=(s:string)=>{if(!/^\d{4}-\d{2}-\d{2}$/.test(s))return null;const d=new Date(s+'T00:00:00');return Number.isFinite(d.getTime())&&day(d)===s?d:null;};
export function initialTrendFilter(now:Date,mode:OperationsPeriod='month'):TrendFilter{return {mode,month:day(now).slice(0,7),year:String(now.getFullYear()),from:day(operationsPeriodStart(now,'month')),to:day(now)};}
export function trendRange(filter:TrendFilter,now:Date){
 let start:Date|null=null,end:Date|null=null;
 if(filter.mode==='customMonth'){start=parseDay(filter.month+'-01');if(start)end=new Date(start.getFullYear(),start.getMonth()+1,1);}
 else if(filter.mode==='customYear'){start=/^\d{4}$/.test(filter.year)?parseDay(filter.year+'-01-01'):null;if(start)end=new Date(start.getFullYear()+1,0,1);}
 else if(filter.mode==='range'){start=parseDay(filter.from);const last=parseDay(filter.to);if(last)end=new Date(last.getFullYear(),last.getMonth(),last.getDate()+1);}
 else{start=operationsPeriodStart(now,filter.mode);end=new Date(now.getFullYear(),now.getMonth(),now.getDate()+1);}
 if(!start||!end||end<=start||start>now||end.getTime()-start.getTime()>366*86400000*5)return null;
 return {start:start.getTime(),end:end.getTime(),cutoff:now.getTime()};
}
export function detailedTrend(tasks:readonly ProcessTask[],filter:TrendFilter,now:Date){
 const range=trendRange(filter,now);
 const buckets:{label:string;start:number;end:number;entries:number;completed:number}[]=[];
 const events:{task:ProcessTask;date:number;kind:'entries'|'completed'}[]=[];
 if(!range)return {range,buckets,events};
 const monthly=filter.mode==='customYear'||filter.mode==='year'||range.end-range.start>95*86400000;
 const hourly=filter.mode==='today';
 let cursor=new Date(range.start);
 while(cursor.getTime()<range.end&&cursor<=now&&buckets.length<370){
  const next=monthly?new Date(cursor.getFullYear(),cursor.getMonth()+1,1):hourly?new Date(cursor.getFullYear(),cursor.getMonth(),cursor.getDate(),cursor.getHours()+1):new Date(cursor.getFullYear(),cursor.getMonth(),cursor.getDate()+1);
  if(next<=cursor)break;
  buckets.push({label:monthly?cursor.toLocaleDateString('pt-BR',{month:'short',year:'2-digit'}):hourly?String(cursor.getHours()).padStart(2,'0')+'h':cursor.toLocaleDateString('pt-BR',{day:'2-digit',month:'2-digit'}),start:cursor.getTime(),end:Math.min(next.getTime(),range.end),entries:0,completed:0});cursor=next;
 }
 for(const task of tasks)for(const [kind,stamp] of [['entries',task.openedAt],['completed',task.completionRegistration?.registeredAt]] as const){
  const date=Date.parse(stamp||'');if(!Number.isFinite(date)||date<range.start||date>=range.end||date>range.cutoff)continue;
  const bucket=buckets.find(b=>date>=b.start&&date<b.end);if(bucket){bucket[kind]++;events.push({task,date,kind});}
 }
 events.sort((a,b)=>b.date-a.date);
 return {range,buckets,events};
}
