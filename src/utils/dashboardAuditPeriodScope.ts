import type {ProcessTask} from '../types';
import type {DashboardPeriodRange} from './dashboardPeriodRange';
import {dashboardCounterScope} from './dashboardCounterScope';
import {dashboardGlobalTrend,dashboardMovementSeries} from './dashboardTemporalSeries';

export type DashboardAuditMovementFilter={range:DashboardPeriodRange;stage:string;user:string};
/** Mesmas fontes da interface; índices são posições originais, não IDs deduzidos. */
export function dashboardAuditPeriodScope(tasks:ProcessTask[],category:string,range:DashboardPeriodRange,now:Date,isActive:(task:ProcessTask)=>boolean,movement?:DashboardAuditMovementFilter){
 const indexed=tasks.map((task,i)=>({task,row:i+1})).filter(({task})=>category==='all'||task.category===category);
 const scope=indexed.map(r=>r.task);
 const counter=dashboardCounterScope(scope,range,now,isActive);
 // Em caso de repetição da mesma referência, consumir somente as ocorrências
 // realmente selecionadas. A auditoria mantém o índice global para diagnóstico.
 const rowSet=(selected:ProcessTask[])=>{
  const remaining=new Map<ProcessTask,number>();
  for(const task of selected)remaining.set(task,(remaining.get(task)??0)+1);
  const result=new Set<number>();
  for(const {task,row} of indexed){const n=remaining.get(task)??0;if(n>0){result.add(row);remaining.set(task,n-1);}}
  return result;
 };
 const registered=rowSet(counter.registered),stock=rowSet(counter.stock);
 const firstRow=new Map<ProcessTask,number>();
 for(const r of indexed)if(!firstRow.has(r.task))firstRow.set(r.task,r.row);
 const trend=dashboardGlobalTrend(scope,range,now);
 const chart=trend.buckets.map(b=>{
  const events=trend.events.filter(e=>e.date>=b.start&&e.date<b.end);
  return {...b,entryRows:events.filter(e=>e.kind==='entries').map(e=>firstRow.get(e.task)!),completionRows:events.filter(e=>e.kind==='completed').map(e=>firstRow.get(e.task)!)};
 });
 const movementTasks=movement?scope.map(task=>({...task,history:(task.history||[]).filter(h=>(movement.stage==='all'||h.newStageName===movement.stage)&&(movement.user==='all'||h.user===movement.user))})):scope;
 const heatmap=dashboardMovementSeries(movementTasks,movement?.range??range,now).map(b=>({date:b.label,start:b.start,end:b.end,count:b.count}));
 return {indexed,scope,counter,registered,stock,chart,heatmap};
}
