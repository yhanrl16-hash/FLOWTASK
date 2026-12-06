import {pendingsWithSavedReview} from './reviewPendings';
import type {ProcessTask,Stage} from '../types';
import {dashboardSlaBucket,inspectionState,isStalled,completionDuration} from './dashboardMetrics';
import {isOpenPriorityProcess,resolveProcessPriority,resolveAutomaticProcessPriority} from './processPriority';
import {effectiveApprovalTime} from './approvalEffectiveTime';
import {isStageAfterApproval,isTaskApproved} from './sla';
import {approvalNavigationBucket} from './approvalNavigation';
import {findDuplicateReviewPairs} from './processDuplicateReview';
import {auditRefundOrigin} from './financialSourceReconciliation';
import {buildReportOperationalMetrics} from './reportOperationalMetrics';
import {hasScheduledPaymentDate} from './paymentEntries';

export type RiskKind='sla'|'inspection'|'payment'|'pending'|'stalled'|'integrity'|'financial'|'duplicate';
export type RiskLevel='critical'|'high'|'moderate';
export type FlowRisk={taskId:string;kind:RiskKind;level:RiskLevel;detail:string};
export const RISK_LABELS:Record<RiskKind,string>={sla:'SLA',inspection:'Vistoria',payment:'Pagamento',pending:'Pendências',stalled:'Sem movimentação',integrity:'Integridade',financial:'Conferência financeira',duplicate:'Possível duplicidade'};
const levelRank:Record<RiskLevel,number>={critical:3,high:2,moderate:1};
const priorityRank={urgente:4,alta:3,normal:2,baixa:1};
const validStamp=(v:unknown)=>typeof v==='string'&&v.trim()?Date.parse(v):NaN;
const uniqueTasks=(tasks:readonly ProcessTask[])=>[...new Map(tasks.filter(t=>t.id).map(t=>[t.id,t])).values()];
const activePending=(task:ProcessTask,stages:Stage[])=>pendingsWithSavedReview(task,stages).filter(p=>p.status==='pendente'||p.status==='em_andamento');
const median=(items:number[])=>{const v=[...items].sort((a,b)=>a-b);const m=Math.floor(v.length/2);return v.length%2?v[m]:(v[m-1]+v[m])/2;};
export function buildFlowIntelligence(tasks:readonly ProcessTask[],stages:Stage[],now:Date,stalledHours=48,clockReady=true){
 const all=uniqueTasks(tasks),active=all.filter(t=>isOpenPriorityProcess(t,stages));
 const risks:FlowRisk[]=[];
 const add=(taskId:string,kind:RiskKind,level:RiskLevel,detail:string)=>risks.push({taskId,kind,level,detail});
 const stageIds=new Set(stages.map(s=>s.id));
 for(const task of active){
  const sla=clockReady?dashboardSlaBucket(task,stages,now):null;
  if(sla==='prazo_vencido')add(task.id,'sla','critical','SLA vencido na etapa atual.');
  else if(sla==='vencendo'||sla==='proximo_do_vencimento')add(task.id,'sla','high','SLA próximo do vencimento.');
  const inspection=inspectionState(task,stages,now);
  if(inspection==='vencida')add(task.id,'inspection','critical','Vistoria vencida.');
  else if(inspection==='ausente'||inspection==='invalida')add(task.id,'inspection','high','Data de vistoria ausente ou inválida.');
  const deadline=resolveAutomaticProcessPriority(task,stages,now);
  if(deadline.daysRemaining!==null&&deadline.daysRemaining<=7){
   if(deadline.source==='pagamento'&&!hasScheduledPaymentDate(task))add(task.id,'payment',deadline.daysRemaining<=0?'critical':'high',deadline.reason);
   if(deadline.source==='vistoria'&&inspection==='valida')add(task.id,'inspection','high',deadline.reason);
  }
  const pending=activePending(task,stages);
  if(pending.length)add(task.id,'pending','high',pending.length+' pendência(s) ativa(s).');
  if(clockReady&&!task.slaPause?.pausedAt&&isStalled(task,stages,now,stalledHours))add(task.id,'stalled','moderate','Sem movimentação de etapa há pelo menos '+stalledHours+' horas úteis.');
  if(!stageIds.has(task.currentStageId))add(task.id,'integrity','high','Etapa atual não localizada no catálogo.');
  if(!task.processNumber?.trim()||!task.enterprise?.trim()||!task.currentAssignee?.trim())add(task.id,'integrity','moderate','Identificação, obra ou responsável ausente.');
  try{
   const discrepancy=auditRefundOrigin(task);
   if(discrepancy&&Number.isFinite(discrepancy.difference))add(task.id,'financial','critical','Divergência entre saldo informado e saldo calculado. Revisar as fontes no processo.');
  }catch{add(task.id,'integrity','moderate','Conferência financeira indisponível para este registro.');}
 }
 const activeIds=new Set(active.map(t=>t.id));
 for(const pair of findDuplicateReviewPairs(all,stages)){
  for(const [a,b] of [[pair.first,pair.second],[pair.second,pair.first]]){
   if(activeIds.has(a.id))add(a.id,'duplicate',pair.requiresBlock?'high':'moderate','Conferir possível coincidência com '+(b.processNumber||'outro processo')+': '+pair.reasons.join(', '));
  }
 }
 const riskByTask=new Map<string,FlowRisk[]>();
 for(const risk of risks){const rows=riskByTask.get(risk.taskId)||[];rows.push(risk);riskByTask.set(risk.taskId,rows);}
 const durations=new Map<string,number[]>();
 for(const task of all){
  const span=completionDuration(task);
  if(span===null||span<=0||validStamp(task.completionRegistration?.registeredAt)>now.getTime())continue;
  const values=durations.get(task.category)||[];values.push(span);durations.set(task.category,values);
 }
 const approvalBoundaryKnown=stages.some(stage=>Number.isFinite(stage.order)&&(stage.isApprovalStage||/aprova[çc][aã]o/i.test(stage.name)));
 // O limite é a última etapa de aprovação configurada, não o ID nem a prioridade.
 // Sem catálogo/limite reconhecido não presumir que um processo ainda está antes da aprovação.
 const classified=active.filter(task=>{
  const stage=stages.find(s=>s.id===task.currentStageId);
  return approvalBoundaryKnown&&Boolean(stage&&Number.isFinite(stage.order));
 });
 const afterApprovalIds=new Set(classified.filter(task=>isStageAfterApproval(task.currentStageId,stages)||isTaskApproved(task,stages)||approvalNavigationBucket(task,stages,now)==='approved').map(task=>task.id));
 const ordered=classified.map(task=>{
  const priority=resolveProcessPriority(task,stages,now);
  const taskRisks=riskByTask.get(task.id)||[];
  const severity=Math.max(0,...taskRisks.map(r=>levelRank[r.level]));
  const samples=durations.get(task.category)||[];
  const start=validStamp(task.openedAt);
  const projected=samples.length>=5&&Number.isFinite(start)&&start<=now.getTime()?start+median(samples):null;
  return {task,priority,risks:taskRisks,severity,samples:samples.length,projected};
 }).sort((a,b)=>b.severity-a.severity||priorityRank[b.priority.level]-priorityRank[a.priority.level]||b.risks.length-a.risks.length||a.task.id.localeCompare(b.task.id));
 const queue=ordered.filter(row=>!afterApprovalIds.has(row.task.id));
 const afterApprovalQueue=ordered.filter(row=>afterApprovalIds.has(row.task.id));
 return {risks:risks.sort((a,b)=>levelRank[b.level]-levelRank[a.level]),queue,afterApprovalQueue,unclassifiedCount:active.length-classified.length,activeCount:active.length,approvalBoundaryKnown};
}

export function buildFlowTimeline(task:ProcessTask,now:Date){
 const rows:{id:string;at:string;source:string;actor:string;detail:string}[]=[];
 const add=(id:string,at:string|undefined,source:string,actor:string,detail:string)=>{
  if(at&&Number.isFinite(validStamp(at))&&validStamp(at)<=now.getTime())rows.push({id,at,source,actor,detail});
 };
 add('opened',task.openedAt,'Cadastro','','Processo aberto');
 for(const h of task.history||[])add('stage:'+h.id,h.timestamp,'Etapa',h.user,h.previousStageName+' → '+h.newStageName);
 for(const a of task.auditLogs||[])add('audit:'+a.id,a.timestamp,'Auditoria',a.user,[a.action,a.previousValue,a.newValue].filter(Boolean).join(' · '));
 for(const a of task.approvals||[])add('approval:'+a.id,a.decidedAt,'Decisão',a.deciderName,a.decision);
 for(const p of task.pendings||[]){add('pending:'+p.id,p.createdAt,'Pendência',p.assignee,p.description);add('pending-closed:'+p.id,p.completedAt,'Pendência',p.assignee,'Conclusão registrada: '+p.description);}
 for(const c of task.comments||[])add('comment:'+c.id,c.createdAt,'Comentário',c.authorName,'Comentário registrado');
 add('forward',task.approvalForwardedAt,'Aprovação',task.approvalForwardedBy||'','Encaminhamento registrado');
 add('effective',task.approvalEffectiveRegistration?.approvedAt,'Aprovação efetiva',task.approvalEffectiveRegistration?.registeredBy||'','Data/hora informada');
 add('completed',task.completionRegistration?.registeredAt,'Conclusão',task.completionRegistration?.registeredBy||'','Conclusão registrada');
 return [...new Map(rows.map(row=>[row.id,row])).values()].sort((a,b)=>validStamp(b.at)-validStamp(a.at));
}

export function buildAdvancedFlowAnalytics(tasks:readonly ProcessTask[],stages:Stage[],now:Date,clockReady=true){
 const all=uniqueTasks(tasks);
 const metrics=buildReportOperationalMetrics(all,stages,now,clockReady);
 const pendingReasons=new Map<string,number>(),responsibles=new Map<string,number>();
 const approvalWaits:number[]=[];
 let firstPass=0,decisionSamples=0;
 for(const t of all){
  const decisions=(t.approvals||[]).filter(a=>Number.isFinite(validStamp(a.decidedAt))&&validStamp(a.decidedAt)<=now.getTime()).sort((a,b)=>validStamp(a.decidedAt)-validStamp(b.decidedAt));
  if(decisions.length){decisionSamples++;if(decisions[0].decision==='aprovado')firstPass++;}
  const effective=effectiveApprovalTime(t,stages,now),forwarded=validStamp(t.approvalForwardedAt);
  if(effective&&Number.isFinite(forwarded)&&validStamp(effective.at)>=forwarded)approvalWaits.push(validStamp(effective.at)-forwarded);
  if(isOpenPriorityProcess(t,stages))for(const p of activePending(t,stages)){
   const label=p.description?.trim()||'Motivo não informado';pendingReasons.set(label,(pendingReasons.get(label)||0)+1);
  }
  const completed=t.completionRegistration;
  if(completed&&Number.isFinite(validStamp(completed.registeredAt))&&validStamp(completed.registeredAt)<=now.getTime()){
   const label=completed.registeredBy||'Não informado';responsibles.set(label,(responsibles.get(label)||0)+1);
  }
 }
 const sort=(m:Map<string,number>)=>[...m.entries()].sort((a,b)=>b[1]-a[1]||a[0].localeCompare(b[0]));
 return {metrics,firstPass,decisionSamples,rework:metrics.reworkCount,processSamples:all.length,approvalWaitSamples:approvalWaits.length,averageApprovalWait:approvalWaits.length?approvalWaits.reduce((a,b)=>a+b,0)/approvalWaits.length:null,pendingReasons:sort(pendingReasons),responsibles:sort(responsibles)};
}
