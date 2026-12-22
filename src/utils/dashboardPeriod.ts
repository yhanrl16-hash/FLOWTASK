import type {ProcessPaymentEntry,ProcessTask} from '../types';

/** Filtro de período da Dashboard. Datas no fuso do navegador; intervalos inclusivos. */
export const DASHBOARD_PERIODS=[
 {id:'all',label:'Todo o período'},
 {id:'today',label:'Hoje'},
 {id:'yesterday',label:'Ontem'},
 {id:'week',label:'Esta semana'},
 {id:'lastWeek',label:'Semana anterior'},
 {id:'month',label:'Este mês'},
 {id:'lastMonth',label:'Mês anterior'},
 {id:'last30',label:'Últimos 30 dias'},
 {id:'last90',label:'Últimos 90 dias'},
 {id:'year',label:'Este ano'},
 {id:'custom',label:'Período personalizado'},
] as const;
export type DashboardPeriodId=typeof DASHBOARD_PERIODS[number]['id'];
/** start inclusivo, end exclusivo. null em start/end = sem limite (todo o período). */
export type DashboardRange={start:number;end:number}|null;

const dayKey=(d:Date)=>[d.getFullYear(),String(d.getMonth()+1).padStart(2,'0'),String(d.getDate()).padStart(2,'0')].join('-');
const parseDay=(value:string)=>{
 if(!/^\d{4}-\d{2}-\d{2}$/.test(value))return null;
 const d=new Date(value+'T00:00:00');
 return Number.isFinite(d.getTime())&&dayKey(d)===value?d:null;
};

/** `valid:false` somente para período personalizado incompleto ou invertido. */
export function resolveDashboardPeriod(period:DashboardPeriodId,now:Date,from='',to=''):{valid:boolean;range:DashboardRange}{
 if(period==='all')return {valid:true,range:null};
 const y=now.getFullYear(),m=now.getMonth(),d=now.getDate(),monday=d-((now.getDay()+6)%7);
 const span=(a:Date,b:Date)=>({valid:true,range:{start:a.getTime(),end:b.getTime()}});
 const tomorrow=new Date(y,m,d+1);
 switch(period){
  case 'today':return span(new Date(y,m,d),tomorrow);
  case 'yesterday':return span(new Date(y,m,d-1),new Date(y,m,d));
  case 'week':return span(new Date(y,m,monday),tomorrow);
  case 'lastWeek':return span(new Date(y,m,monday-7),new Date(y,m,monday));
  case 'month':return span(new Date(y,m,1),tomorrow);
  case 'lastMonth':return span(new Date(y,m-1,1),new Date(y,m,1));
  case 'last30':return span(new Date(y,m,d-29),tomorrow);
  case 'last90':return span(new Date(y,m,d-89),tomorrow);
  case 'year':return span(new Date(y,0,1),tomorrow);
  default:{
   const start=parseDay(from),last=parseDay(to);
   if(!start||!last||last<start)return {valid:false,range:{start:0,end:0}};
   return span(start,new Date(last.getFullYear(),last.getMonth(),last.getDate()+1));
  }
 }
}

/** Data sem registro ou inválida só entra em "Todo o período". */
export function isInDashboardRange(value:string|undefined,range:DashboardRange):boolean{
 if(!range)return true;
 const time=/^\d{4}-\d{2}-\d{2}$/.test(value||'')?Date.parse(value+'T00:00:00'):Date.parse(value||'');
 return Number.isFinite(time)&&time>=range.start&&time<range.end;
}

/** Pagamento comprovado conta na data paga; os demais, na data programada. */
export const paymentEntryInRange=(entry:ProcessPaymentEntry,range:DashboardRange)=>
 isInDashboardRange(entry.status==='pago'?entry.paidDate:entry.plannedDate,range);

export function dashboardRangeDays(range:DashboardRange){
 return range?{from:dayKey(new Date(range.start)),to:dayKey(new Date(range.end-1))}:null;
}

export function describeDashboardRange(range:DashboardRange):string{
 if(!range)return 'Todo o período';
 const a=new Date(range.start).toLocaleDateString('pt-BR'),b=new Date(range.end-1).toLocaleDateString('pt-BR');
 return a===b?a:a+' a '+b;
}

/** Entradas (abertura) e conclusões registradas dentro do período. */
export function dashboardPeriodTrend(tasks:readonly ProcessTask[],range:DashboardRange,now:Date){
 const stamps=tasks.flatMap(t=>[Date.parse(t.openedAt||''),Date.parse(t.completionRegistration?.registeredAt||'')]).filter(v=>Number.isFinite(v)&&v<=now.getTime());
 const start=range?range.start:stamps.reduce((min,v)=>Math.min(min,v),now.getTime());
 const end=Math.min(range?range.end:now.getTime()+1,now.getTime()+1);
 const days=(end-start)/86400000;
 const unit=days<=1?'hour':days<=95?'day':'month';
 const rows:{label:string;start:number;end:number;entries:number;completed:number}[]=[];
 const first=new Date(start);
 let cursor=unit==='month'?new Date(first.getFullYear(),first.getMonth(),1):new Date(first.getFullYear(),first.getMonth(),first.getDate());
 while(cursor.getTime()<end&&rows.length<600){
  const next=unit==='month'?new Date(cursor.getFullYear(),cursor.getMonth()+1,1):unit==='day'?new Date(cursor.getFullYear(),cursor.getMonth(),cursor.getDate()+1):new Date(cursor.getFullYear(),cursor.getMonth(),cursor.getDate(),cursor.getHours()+1);
  if(next<=cursor)break;
  const label=unit==='month'?cursor.toLocaleDateString('pt-BR',{month:'short',year:'2-digit'}):unit==='hour'?String(cursor.getHours()).padStart(2,'0')+'h':cursor.toLocaleDateString('pt-BR',{day:'2-digit',month:'2-digit'});
  rows.push({label,start:cursor.getTime(),end:next.getTime(),entries:0,completed:0});cursor=next;
 }
 for(const task of tasks)for(const [kind,stamp] of [['entries',task.openedAt],['completed',task.completionRegistration?.registeredAt]] as const){
  const time=Date.parse(stamp||'');
  if(!Number.isFinite(time)||time<start||time>=end)continue;
  const row=rows.find(r=>time>=r.start&&time<r.end);if(row)row[kind]++;
 }
 return rows;
}
