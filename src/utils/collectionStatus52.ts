import type {ProcessTask,Stage,PendingItem} from '../types';
import {isStageAfterApproval,isTaskCanceled,isTaskClosed,isTaskApproved} from './sla';
export const COLLECTION_STATUS_52_ID='post-approval:collection-status-52';
export const COLLECTION_STATUS_52_LABEL='Incluir Status de Cobrança — Cód. 52 — SPE CANCELADA UNILATERAL';
const norm=(v:string)=>v.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toUpperCase();
export function isCollectionStatus52Pending(p:PendingItem){
 const d=norm(p.description||'');
 return p.id===COLLECTION_STATUS_52_ID||(/\b52\b/.test(d)&&d.includes('SPE CANCELADA UNILATERAL')&&d.includes('STATUS DE COBRANCA'));
}
export function collectionStatus52Done(task:ProcessTask){
 return (task.pendings||[]).some(p=>isCollectionStatus52Pending(p)&&p.status==='concluida'&&Boolean(p.completedAt&&Number.isFinite(Date.parse(p.completedAt))));
}
export function requiresCollectionStatus52(task:ProcessTask,stages:Stage[]){
 return !isTaskCanceled(task.currentStageId,stages)&&(isStageAfterApproval(task.currentStageId,stages)||isTaskApproved(task,stages));
}
export function ensureCollectionStatus52(task:ProcessTask,at:string):ProcessTask{
 if(collectionStatus52Done(task))return task;
 const existing=(task.pendings||[]).find(isCollectionStatus52Pending);
 if(existing&&['pendente','em_andamento'].includes(existing.status))return task;
 const pending:PendingItem={...existing,id:existing?.id||COLLECTION_STATUS_52_ID,description:COLLECTION_STATUS_52_LABEL,assignee:task.currentAssignee||'Responsável não informado',createdAt:existing?.createdAt||at,deadline:existing?.deadline||'',status:'pendente',stageId:task.currentStageId,completedAt:undefined};
 return {...task,pendings:[...(task.pendings||[]).filter(p=>p.id!==pending.id),pending]};
}
export function collectionStatus52ReturnStage(stages:Stage[]){
 return [...stages].sort((a,b)=>a.order-b.order).find(s=>isStageAfterApproval(s.id,stages)&&!isTaskClosed(s.id,stages)&&!s.isApprovalStage&&!s.isPaymentStage&&!['archive','completed','payments','approvals'].some(g=>s.sidebarGroup===g||s.sidebarGroups?.includes(g)));
}
