import {missingUnilateralFinancialRequirements,synchronizeUnilateralFinancialPendings,FINANCIAL_PENDING_PREFIX} from './unilateralFinancialFinalization';
import type {ProcessTask,Stage,PendingItem,User} from '../types';
import {isStageAfterApproval,isTaskCanceled,isTaskApproved} from './sla';
import {savedProcessFolderPath,synchronizeFolderPathPending,PROCESS_FOLDER_PATH_PENDING_ID} from './processFolderPathPending';
import {isRoutedTo,hasActualArchiveRecord} from './myPendingTasks';

export const STATUS52_ID='post-approval:collection-status-52';
export const CAPYS_ID='post-approval:capys-responsible-comment';
export const STATUS52_LABEL='Incluir Status de Cobrança — Cód. 52 — SPE CANCELADA UNILATERAL';
export const CAPYS_LABEL='Confirmar comentário no CAPYS direcionado à pessoa responsável';
const norm=(v:string)=>v.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toUpperCase();
export const isStatus52=(p:PendingItem)=>p.id===STATUS52_ID||(/\b52\b/.test(p.description||'')&&norm(p.description||'').includes('SPE CANCELADA UNILATERAL'));
const done=(p:PendingItem)=>p.status==='concluida'&&Boolean(p.completedAt&&Number.isFinite(Date.parse(p.completedAt)));
export const status52Done=(t:ProcessTask)=>(t.pendings||[]).some(p=>isStatus52(p)&&done(p));
export const capysDone=(t:ProcessTask)=>(t.pendings||[]).some(p=>p.id===CAPYS_ID&&done(p)&&Boolean(p.notes?.startsWith('Destinatário CAPYS: ')&&p.notes.slice('Destinatário CAPYS: '.length).trim()));
export function missingArchiveRequirements(task:ProcessTask){
 return [...missingUnilateralFinancialRequirements(task),!status52Done(task)?STATUS52_LABEL:'',!capysDone(task)?CAPYS_LABEL:'',!savedProcessFolderPath(task)?'Informar o caminho da pasta / diretório do processo':''].filter(Boolean);
}
export function assertArchiveRequirements(task:ProcessTask){
 const missing=missingArchiveRequirements(task);
 if(missing.length)throw Error('Arquivo bloqueado: '+missing.join('; '));
}
export function afterApproval(task:ProcessTask,stages:readonly Stage[]){
 return !isTaskCanceled(task.currentStageId,[...stages])&&(isStageAfterApproval(task.currentStageId,[...stages])||isTaskApproved(task,[...stages])||Boolean(task.approvalEffectiveRegistration?.approvedAt));
}
export function requiresArchiveRecall(task:ProcessTask,stages:readonly Stage[]){
 const stage=stages.find(s=>s.id===task.currentStageId);
 return !isTaskCanceled(task.currentStageId,[...stages])&&!/^(?:processo )?cancelad[oa]s?$/i.test(stage?.name.trim()||'')&&hasActualArchiveRecord(task)&&missingArchiveRequirements(task).length>0;
}
export function ensurePostApprovalPendings(task:ProcessTask,at:string):ProcessTask{
 let next=task;
 const add=(id:string,description:string,match:(p:PendingItem)=>boolean,complete:boolean)=>{
  if(complete)return;
  const old=(next.pendings||[]).find(match);
  if(old&&['pendente','em_andamento'].includes(old.status))return;
  const entry:PendingItem={...old,id:old?.id||id,description,assignee:next.currentAssignee||'A definir',createdAt:old?.createdAt||at,deadline:old?.deadline||'',status:'pendente',stageId:next.currentStageId,completedAt:undefined};
  next={...next,pendings:[...(next.pendings||[]).filter(p=>p.id!==entry.id),entry]};
 };
 add(STATUS52_ID,STATUS52_LABEL,isStatus52,status52Done(next));
 add(CAPYS_ID,CAPYS_LABEL,p=>p.id===CAPYS_ID,capysDone(next));
 // Materialize the existing canonical path pending even when already fulfilled.
 if(!(next.pendings||[]).some(p=>p.id===PROCESS_FOLDER_PATH_PENDING_ID)){
  next={...next,pendings:[...(next.pendings||[]),{id:PROCESS_FOLDER_PATH_PENDING_ID,description:'Informar o caminho da pasta / diretório do processo',assignee:next.currentAssignee||'A definir',createdAt:at,deadline:'',status:'pendente',stageId:next.currentStageId}]};
 }
 return synchronizeUnilateralFinancialPendings(synchronizeFolderPathPending(next,at),at);
}
export function explicitlyInArchive(task:ProcessTask,stages:readonly Stage[]){
 const stage=stages.find(s=>s.id===task.currentStageId);
 return Boolean(task.isArchived||isRoutedTo(task,'archive')||stage?.sidebarGroups?.includes('archive')||stage?.sidebarGroup==='archive');
}
export function finalizedStage(stages:readonly Stage[]){
 return stages.find(s=>s.sidebarGroups?.includes('completed')&&!s.sidebarGroups.includes('archive')&&!s.isCanceled&&!s.isApprovalStage)||
 stages.find(s=>s.sidebarGroup==='completed'&&!s.sidebarGroups?.includes('archive')&&!s.isCanceled&&!s.isApprovalStage)||
 stages.find(s=>s.isFinal&&!s.isCanceled&&!s.isApprovalStage&&!s.sidebarGroups?.includes('archive')&&s.sidebarGroup!=='archive');
}
/** Moves archived tasks without complete prerequisites to Finalizados; no fabricated completion or payment. */
export function regularizePostApproval(task:ProcessTask,stages:readonly Stage[],actor:Pick<User,'name'>,at:string,recallPreviouslyBlocked=false):ProcessTask{
 if(!afterApproval(task,stages)&&!requiresArchiveRecall(task,stages)&&!recallPreviouslyBlocked)return task;
 let next=ensurePostApprovalPendings(task,at);
 if(!requiresArchiveRecall(next,stages)&&!(recallPreviouslyBlocked&&hasActualArchiveRecord(next)))return next;
 const target=finalizedStage(stages);
 if(!target)throw Error('Configure uma etapa exclusiva de Finalizados antes de regularizar.');
 if((task.remittances||[]).some(r=>Date.parse(r.sentAt)>=Date.parse(at)))throw Error('Remessa simultânea ou futura: confira o processo.');
 const reason='Retorno do Arquivo para Finalizados — requisitos pós-aprovação pendentes';
 const id='post-approval-return:'+task.id+':'+at;
 const source=stages.find(s=>s.id===task.currentStageId)?.name||task.currentStageId;
 next={...next,isArchived:false,archivedAt:undefined,archivedBy:undefined,archiveDestination:undefined,archiveNotes:undefined,currentStageId:target.id,currentStageStartedAt:at,currentStageDeadlineAt:'',slaPause:undefined,
  pendings:(next.pendings||[]).map(p=>(isStatus52(p)||p.id===CAPYS_ID||p.id===PROCESS_FOLDER_PATH_PENDING_ID||p.id.startsWith(FINANCIAL_PENDING_PREFIX))&&!done(p)?{...p,stageId:target.id,stageName:target.name}:p),
  timers:(task.timers||[]).map(t=>t.status==='em_andamento'?{...t,status:'concluido_sem_afericao' as const,endedAt:at,endedBy:actor.name,elapsedMs:Math.max(0,Date.parse(at)-(Date.parse(t.startedAt)||Date.parse(at))),reason}:t),
  history:[{id,timestamp:at,user:actor.name,previousStageName:source,newStageName:target.name,reason},...(task.history||[])],
  auditLogs:[{id:'audit-'+id,taskId:task.id,processNumber:task.processNumber,timestamp:at,user:actor.name,action:reason,previousValue:source,newValue:target.name,details:JSON.stringify({archivedAt:task.archivedAt,archivedBy:task.archivedBy,archiveDestination:task.archiveDestination,archiveNotes:task.archiveNotes,completionRegistration:task.completionRegistration})},...(task.auditLogs||[])]};
 return next;
}
