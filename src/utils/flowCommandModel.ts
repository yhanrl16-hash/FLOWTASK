import type {ProcessTask,Stage} from '../types';
import type {DashboardPeriodRange} from './dashboardPeriodRange';
import type {FlowRisk} from './flowIntelligence';
import {operationsStageVolume} from './operationsCenter';
import {buildReportOperationalMetrics} from './reportOperationalMetrics';

export const FLOWCOMMAND_PANELS={
 'ops-base':['base.total','base.active','base.final','base.canceled','base.archive','navigation.missingStage','navigation.review','navigation.approval','navigation.paymentControl','navigation.paying','navigation.completed'],
 'ops-entries':['history.opened','history.completed'],
 'ops-approval-forwardings':['history.approvalForwarded.daily'],
 'ops-workflow':['stage.active','stage.passages','stage.mean','quality.correction'],
 'ops-gauge':['sla.health','sla.onTime12h','sla.attention','sla.due','sla.overdue','sla.overdue24h','sla.overdue48h','sla.paused'],
 'ops-attention':['risk.audit.records','risk.critical.processes','risk.automated.matches'],
 'ops-priorities':['priority.open.highOrUrgent'],
 'ops-stalled':['history.inactivity.businessHours'],
 'review-work-average':['review.active.localTime'],
 'productivity':['responsible.assigned.pending','responsible.assigned.active','responsible.assigned.overdue','responsible.assigned.final','responsible.completion.mean'],
 'ops-advanced-analytics':['approval.firstPass','approval.wait','sla.historical','pending.reasons','completion.registrars'],
 'ops-analytics':['history.movements'],
 'ops-finance':['category.unilateral','category.bilateral','category.legal','finance.agreements','finance.refunds','finance.iptu','finance.withheld','finance.costs','finance.lawyer','finance.planned','finance.paid','finance.paymentRisk']
} as const;
export const flowCommandOwnership=()=>Object.entries(FLOWCOMMAND_PANELS).flatMap(([panel,keys])=>keys.map(key=>({panel,key})));
export function duplicateMetricOwners(owners:readonly {panel:string;key:string}[]){
 const grouped=new Map<string,string[]>();for(const {key,panel} of owners)grouped.set(key,[...(grouped.get(key)||[]),panel]);
 return [...grouped].filter(([,panels])=>panels.length>1).map(([key,panels])=>({key,panels}));
}
export function flowCommandStages(tasks:ProcessTask[],stages:Stage[],now:Date,clockReady:boolean,activeScope:ProcessTask[]=tasks,range?:DashboardPeriodRange){
 const volume=new Map(operationsStageVolume(activeScope,stages).map(r=>[r.stage.id,r.count]));
 const metrics=buildReportOperationalMetrics(range&&range.kind!=='all'?activeScope:tasks,stages,now,clockReady,range);
 const history=new Map(metrics.stageRows.map(r=>[r.id,r]));
 return {rows:[...stages].sort((a,b)=>a.order-b.order).map(s=>({stageId:s.id,name:s.name,active:volume.get(s.id)||0,passages:history.get(s.id)?.passages||0,averageMs:history.get(s.id)?.averageMs??null})).filter(r=>r.active>0||r.passages>0),reworkCount:metrics.reworkCount,reworkBase:range&&range.kind!=='all'?activeScope.length:tasks.length};
}
export function flowCommandRisks(risks:readonly FlowRisk[],scope:ReadonlySet<string>){
 const attention=new Map<string,FlowRisk[]>(),payment=new Set<string>();
 for(const risk of risks){
  if(!scope.has(risk.taskId)||risk.kind==='sla')continue;
  if(risk.kind==='payment'){payment.add(risk.taskId);continue;}
  const list=attention.get(risk.taskId)||[];
  if(!list.some(r=>r.kind===risk.kind&&r.detail===risk.detail))list.push(risk);
  attention.set(risk.taskId,list);
 }
 return {attention:[...attention].map(([taskId,risks])=>({taskId,risks})),paymentIds:[...payment]};
}
export function flowCommandMovements(tasks:readonly ProcessTask[],now:Date,month=''){
 const matched=/^(\d{4})-(0[1-9]|1[0-2])$/.exec(month);
 const first=matched?new Date(Number(matched[1]),Number(matched[2])-1,1):new Date(now.getFullYear(),now.getMonth(),now.getDate()-34);
 const count=matched?new Date(first.getFullYear(),first.getMonth()+1,0).getDate():35;
 return Array.from({length:count},(_,i)=>{const d=new Date(first.getFullYear(),first.getMonth(),first.getDate()+i);return {date:d.toLocaleDateString('pt-BR'),count:tasks.reduce((a,t)=>a+(t.history||[]).filter(h=>{const v=new Date(h.timestamp);return v.toDateString()===d.toDateString()&&v<=now;}).length,0)};});
}
export type PanelBounds={id:string;x:number;y:number;width:number;height:number;scrollHeight:number;clientHeight:number};
export function inspectFlowCommandLayout(cards:readonly PanelBounds[],gap=6){
 const overlaps:{first:string;second:string}[]=[],verticalGaps:{above:string;below:string;pixels:number}[]=[];
 for(const a of cards)for(const b of cards){
  if(a===b)continue;
  const width=Math.min(a.x+a.width,b.x+b.width)-Math.max(a.x,b.x);
  const height=Math.min(a.y+a.height,b.y+b.height)-Math.max(a.y,b.y);
  if(width>1&&height>1&&cards.indexOf(a)<cards.indexOf(b))overlaps.push({first:a.id,second:b.id});
 }
 for(const b of cards){
  const candidates=cards.filter(a=>a!==b&&Math.min(a.x+a.width,b.x+b.width)-Math.max(a.x,b.x)>1&&a.y+a.height<=b.y+1);
  if(!candidates.length)continue;
  const a=candidates.reduce((best,next)=>next.y+next.height>best.y+best.height?next:best);
  const pixels=b.y-(a.y+a.height);
  if(pixels>gap+4)verticalGaps.push({above:a.id,below:b.id,pixels});
 }
 return {overlaps,verticalGaps,scrolling:cards.filter(c=>c.scrollHeight>c.clientHeight+1).map(c=>c.id),limits:'Geometria de caixas renderizadas; lacunas são candidatas, não prova de espaço aproveitável; não mede espaços internos de texto.'};
}
