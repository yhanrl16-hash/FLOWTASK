import type {ProcessTask} from '../types';
import {DASHBOARD_TIME_ZONE,resolveDashboardPeriod,type DashboardPeriodRange} from './dashboardPeriodRange.ts';
type Range=Extract<DashboardPeriodRange,{kind:'range'}>;
const DAY=86400000;
const fmt=new Intl.DateTimeFormat('en-CA',{timeZone:DASHBOARD_TIME_ZONE,year:'numeric',month:'2-digit',day:'2-digit'});
export function dashboardEventDay(time:number):string{
 const parts=fmt.formatToParts(time);const get=(type:string)=>parts.find(p=>p.type===type)?.value||'';
 return get('year').padStart(4,'0')+'-'+get('month')+'-'+get('day');
}
const civil=(day:string)=>Date.parse(day+'T00:00:00Z');
const dayLabel=(ms:number)=>new Date(ms).toISOString().slice(0,10);
const short=(day:string)=>day.slice(8,10)+'/'+day.slice(5,7)+'/'+day.slice(0,4);
export function dashboardMonthRange(month:string,now:Date):DashboardPeriodRange{
 if(!/^\d{4}-(0[1-9]|1[0-2])$/.test(month))return {kind:'invalid',reason:'invalid-custom-date'};
 const start=month+'-01',first=new Date(civil(start));
 first.setUTCMonth(first.getUTCMonth()+1,0);
 return resolveDashboardPeriod('custom',now,{from:start,to:dayLabel(first.getTime())});
}
export function intersectDashboardRanges(a:DashboardPeriodRange,b:DashboardPeriodRange):DashboardPeriodRange{
 if(a.kind==='invalid'||b.kind==='invalid')return {kind:'invalid',reason:'invalid-period'};
 if(a.kind==='all')return b;if(b.kind==='all')return a;
 const startMs=Math.max(a.startMs,b.startMs),endExclusiveMs=Math.min(a.endExclusiveMs,b.endExclusiveMs);
 if(startMs>=endExclusiveMs)return {kind:'invalid',reason:'invalid-period'};
 return {kind:'range',startMs,endExclusiveMs,startDay:dashboardEventDay(startMs),endDay:dashboardEventDay(endExclusiveMs-1)};
}
type Dated<T>={date:number;value:T};
export type DashboardSeriesBucket<T>={key:string;label:string;start:number;end:number;events:T[]};
/** Eventos observados, sem projeção futura. Agrupamento civil no fuso de Brasília.
 * Períodos extensos passam a semanas, meses ou anos; nunca truncam registros. */
export function dashboardEventSeries<T>(events:readonly Dated<T>[],range:DashboardPeriodRange,now:Date):DashboardSeriesBucket<T>[]{
 if(range.kind==='invalid'||!Number.isFinite(now.getTime()))return [];
 const valid=events.filter(e=>Number.isFinite(e.date)&&e.date<=now.getTime()&&(range.kind==='all'||(e.date>=range.startMs&&e.date<range.endExclusiveMs)));
 if(range.kind==='all'&&!valid.length)return [];
 let min=Infinity,max=-Infinity;
 for(const e of valid){min=Math.min(min,e.date);max=Math.max(max,e.date);}
 const startDay=range.kind==='range'?range.startDay:dashboardEventDay(min);
 const lastDay=range.kind==='range'?(range.endDay<dashboardEventDay(now.getTime())?range.endDay:dashboardEventDay(now.getTime())):dashboardEventDay(max);
 const first=civil(startDay),last=civil(lastDay);
 if(!Number.isFinite(first)||!Number.isFinite(last)||first>last)return [];
 const span=(last-first)/DAY+1;
 const unit=span<=40?'day':span<=100?'week':span<=366*5?'month':'year';
 const yearStep=Math.max(1,Math.ceil(span/365/100));
 const rows:DashboardSeriesBucket<T>[]=[];
 for(let cursor=first;cursor<=last;){
  const d=new Date(cursor);let next:number;
  if(unit==='day')next=cursor+DAY;
  else if(unit==='week')next=cursor+(7-d.getUTCDay())*DAY;
  else if(unit==='month'){d.setUTCMonth(d.getUTCMonth()+1,1);next=d.getTime();}
  else{d.setUTCFullYear(d.getUTCFullYear()+yearStep,0,1);next=d.getTime();}
  const from=dayLabel(cursor),to=dayLabel(Math.min(next-DAY,last));
  const bounds=resolveDashboardPeriod('custom',now,{from,to});
  if(bounds.kind!=='range'||next<=cursor)break;
  const label=from===to?short(from):short(from)+'–'+short(to);
  rows.push({key:from,label,start:bounds.startMs,end:bounds.endExclusiveMs,events:[]});cursor=next;
 }
 for(const event of valid){
  // Busca binária evita varrer todos os buckets por evento.
  let low=0,high=rows.length;
  while(low<high){const mid=(low+high)>>>1;if(rows[mid].end<=event.date)low=mid+1;else high=mid;}
  const row=rows[low];if(row&&event.date>=row.start)row.events.push(event.value);
 }
 return rows;
}
export type DashboardTrendEvent={task:ProcessTask;date:number;kind:'entries'|'completed'};
export function dashboardGlobalTrend(tasks:readonly ProcessTask[],range:DashboardPeriodRange,now:Date){
 const events:DashboardTrendEvent[]=[];
 const seen=new Set<string>();
 for(const task of tasks){if(seen.has(task.id))continue;seen.add(task.id);
  for(const [kind,stamp] of [['entries',task.openedAt],['completed',task.completionRegistration?.registeredAt]] as const){
   const date=Date.parse(stamp||'');if(Number.isFinite(date))events.push({task,date,kind});
  }
 }
 const grouped=dashboardEventSeries(events.map(event=>({date:event.date,value:event})),range,now);
 return {range:range.kind==='invalid'?null:range,buckets:grouped.map(b=>({label:b.label,start:b.start,end:b.end,entries:b.events.filter(e=>e.kind==='entries').length,completed:b.events.filter(e=>e.kind==='completed').length})),events:grouped.flatMap(b=>b.events).sort((a,b)=>b.date-a.date)};
}
export function dashboardMovementSeries(tasks:readonly ProcessTask[],range:DashboardPeriodRange,now:Date){
 const events=tasks.flatMap(task=>(task.history||[]).map(entry=>({date:Date.parse(entry.timestamp),value:{task,entry}})));
 return dashboardEventSeries(events,range,now).map(row=>({...row,count:row.events.length}));
}
export function dashboardForwardingSeries(tasks:readonly ProcessTask[],range:DashboardPeriodRange,now:Date){
 return dashboardEventSeries(tasks.map(task=>({date:Date.parse(task.approvalForwardedAt||''),value:task})),range,now).map(row=>({...row,count:row.events.length}));
}

export function dashboardDetailRange(globalRange:DashboardPeriodRange,filter:{mode:string;month:string;year:string;from:string;to:string},now:Date):DashboardPeriodRange{
 if(filter.mode==='global')return globalRange;
 let local:DashboardPeriodRange;
 if(filter.mode==='customMonth')local=dashboardMonthRange(filter.month,now);
 else if(filter.mode==='customYear')local=resolveDashboardPeriod('custom',now,{from:filter.year+'-01-01',to:filter.year+'-12-31'});
 else if(filter.mode==='range')local=resolveDashboardPeriod('custom',now,{from:filter.from,to:filter.to});
 else if(filter.mode==='today'||filter.mode==='week'||filter.mode==='month'||filter.mode==='year')local=resolveDashboardPeriod(filter.mode,now);
 else local={kind:'invalid',reason:'invalid-period'};
 return intersectDashboardRanges(globalRange,local);
}
