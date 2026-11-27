import type {ProcessTask,Stage} from '../types';
import {isProcessInNavigationGroup} from './processNavigationCounts';
import {isTaskClosed,isStageAfterApproval} from './sla';
import {hasApprovalForwardingDateTime} from './approvalForwardingPending';
import {validateEffectiveApprovalTime} from './approvalEffectiveTime';
export const APPROVAL_NAVIGATION_TABS=[
 {id:'pending',label:'Pendentes de envio'},
 {id:'sent',label:'Enviados'},
 {id:'approved',label:'Aprovados'},
] as const;
export type ApprovalNavigationTab=typeof APPROVAL_NAVIGATION_TABS[number]['id'];
const stamp=(v:unknown)=>typeof v==='string'&&v.trim()?Date.parse(v):NaN;
const normalize=(v:string)=>v.normalize('NFD').replace(/[\u0300-\u036f]/g,'').trim().toLowerCase();

/** Classificação operacional somente leitura. Uma etapa posterior, isoladamente,
 * não comprova aprovação. Retornos à espera não reutilizam decisão anterior. */
export function approvalNavigationBucket(task:ProcessTask,stages:Stage[],now:Date):ApprovalNavigationTab|null{
 if(task.isArchived||isTaskClosed(task.currentStageId,stages)||isProcessInNavigationGroup(task,stages,'archive'))return null;
 const inGroup=isProcessInNavigationGroup(task,stages,'approvals');
 const current=stages.find(stage=>stage.id===task.currentStageId);
 const approvedStage=Boolean(current&&/^(processo aprovado|aprovad[oa]s?)$/.test(normalize(current.name)));
 const forwarded=hasApprovalForwardingDateTime(task)&&stamp(task.approvalForwardedAt)<=now.getTime();
 const latest=(task.approvals||[]).filter(item=>Number.isFinite(stamp(item.decidedAt))&&stamp(item.decidedAt)<=now.getTime())
  .reduce<ProcessTask['approvals'][number]|undefined>((best,item)=>!best||stamp(item.decidedAt)>stamp(best.decidedAt)?item:best,undefined);
 const effective=task.approvalEffectiveRegistration?.approvedAt;
 const manual=Boolean(effective&&!validateEffectiveApprovalTime(task,effective,now));
 const compatibleDecision=latest?.decision==='aprovado'&&(!forwarded||stamp(latest.decidedAt)>=stamp(task.approvalForwardedAt));
 const currentRoundDecision=compatibleDecision&&(!inGroup||approvedStage||
  (forwarded&&stamp(latest!.decidedAt)>=stamp(task.approvalForwardedAt))||
  (Number.isFinite(stamp(task.currentStageStartedAt))&&stamp(latest!.decidedAt)>=stamp(task.currentStageStartedAt)));
 const rejectedAfterManual=Boolean(manual&&latest&&latest.decision!=='aprovado'&&stamp(latest.decidedAt)>=stamp(effective));
 const approved=approvedStage||currentRoundDecision||(manual&&!rejectedAfterManual);
 if(approved&&(inGroup||approvedStage||isStageAfterApproval(task.currentStageId,stages)))return 'approved';
 if(!inGroup)return null;
 return forwarded?'sent':'pending';
}
export function getApprovalNavigationBuckets(tasks:readonly ProcessTask[],stages:Stage[],now:Date){
 const buckets:Record<ApprovalNavigationTab,ProcessTask[]>={pending:[],sent:[],approved:[]};
 const seen=new Set<string>();
 for(const task of tasks){
  if(!task.id||seen.has(task.id))continue;
  seen.add(task.id);
  const bucket=approvalNavigationBucket(task,stages,now);
  if(bucket)buckets[bucket].push(task);
 }
 return buckets;
}
export function approvalNavigationCount(tasks:readonly ProcessTask[],stages:Stage[],now:Date):number{
 const buckets=getApprovalNavigationBuckets(tasks,stages,now);
 return buckets.pending.length+buckets.sent.length+buckets.approved.length;
}
