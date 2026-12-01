import {savedProcessFolderPath,synchronizeFolderPathPending} from './processFolderPathPending';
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

export const CAPYS_RESPONSIBLE_PENDING_ID='post-approval:capys-responsible-comment';
export const CAPYS_RESPONSIBLE_PENDING_LABEL='Confirmar comentário inserido no CAPYS e direcionado à pessoa responsável';
export function capysResponsibleCommentDone(task:ProcessTask){
 return (task.pendings||[]).some(p=>p.id===CAPYS_RESPONSIBLE_PENDING_ID&&p.status==='concluida'&&Boolean(p.completedAt&&Number.isFinite(Date.parse(p.completedAt)))&&Boolean(p.notes?.trim()));
}
export function archiveRequirementsMissing(task:ProcessTask):string[]{
 return [!collectionStatus52Done(task)?COLLECTION_STATUS_52_LABEL:'',!capysResponsibleCommentDone(task)?CAPYS_RESPONSIBLE_PENDING_LABEL:'',!savedProcessFolderPath(task)?'Informar o caminho da pasta / diretório do processo':''].filter(Boolean);
}
export function archiveRequirementsDone(task:ProcessTask){return archiveRequirementsMissing(task).length===0;}
export function ensureArchiveRequirements(task:ProcessTask,at:string):ProcessTask{
 const next=synchronizeFolderPathPending(ensureCollectionStatus52(task,at),at);
 if(capysResponsibleCommentDone(next))return next;
 const existing=(next.pendings||[]).find(p=>p.id===CAPYS_RESPONSIBLE_PENDING_ID);
 if(existing&&['pendente','em_andamento'].includes(existing.status))return next;
 const pending:PendingItem={...existing,id:CAPYS_RESPONSIBLE_PENDING_ID,description:CAPYS_RESPONSIBLE_PENDING_LABEL,assignee:next.currentAssignee||'Responsável não informado',createdAt:existing?.createdAt||at,deadline:existing?.deadline||'',status:'pendente',stageId:next.currentStageId,completedAt:undefined,notes:undefined};
 return {...next,pendings:[...(next.pendings||[]).filter(p=>p.id!==pending.id),pending]};
}
export function assertArchiveRequirements(task:ProcessTask){
 const missing=archiveRequirementsMissing(task);
 if(missing.length)throw Error('Encaminhamento ao Arquivo bloqueado. Pendências obrigatórias: '+missing.join('; '));
}
