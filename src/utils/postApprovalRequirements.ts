import {addWorkingMs} from './slaWorkSchedule';
import {synchronizeApprovalForwardingPending} from './approvalForwardingPending';
import {appendStageTransitionComment} from './stageTransitionComment';
import {missingUnilateralFinancialRequirements,synchronizeUnilateralFinancialPendings,FINANCIAL_PENDING_PREFIX,isFormalFinalStage} from './unilateralFinancialFinalization';
import type {ProcessTask,Stage,PendingItem,User} from '../types';
import {isStageAfterApproval,isTaskCanceled,isTaskApproved,isTaskSlaExempt,SLA_MS} from './sla';
import {missingProcessFolderPath,requiresProcessFolderPath,synchronizeFolderPathPending,PROCESS_FOLDER_PATH_PENDING_ID} from './processFolderPathPending';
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
 return [...missingUnilateralFinancialRequirements(task),!status52Done(task)?STATUS52_LABEL:'',!capysDone(task)?CAPYS_LABEL:'',missingProcessFolderPath(task)?'Informar o caminho da pasta / diretório do processo':''].filter(Boolean);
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
 if(requiresProcessFolderPath(next)&&!(next.pendings||[]).some(p=>p.id===PROCESS_FOLDER_PATH_PENDING_ID)){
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
const archiveStage=(stage:Stage|undefined)=>Boolean(stage&&(stage.sidebarGroup==='archive'||stage.sidebarGroups?.includes('archive')||/^arquivo(?: geral)?$/i.test(stage.name.trim())));
const canceledStage=(stage:Stage,stages:readonly Stage[])=>isTaskCanceled(stage.id,[...stages])||/^(?:processo )?cancelad[oa]s?$/i.test(stage.name.trim());
const financialGate=(stage:Stage)=>isFormalFinalStage(stage)||/^(?:pagamento realizado|pagamento conclu[ií]do|pagamento confirmado|pagamento efetuado)$/i.test(stage.name.trim());
export function stageRecallBlocks(task:ProcessTask,stage:Stage):string[]{
 if(archiveStage(stage))return missingArchiveRequirements(task);
 return financialGate(stage)?missingUnilateralFinancialRequirements(task):[];
}
/** Include older automatic recalls still stuck in an incompatible stage. A later
 * deliberate administrator movement must not be undone by this migration. */
export function needsStageRecall(task:ProcessTask,stages:readonly Stage[]):boolean{
 const current=stages.find(s=>s.id===task.currentStageId);
 if(isTaskCanceled(task.currentStageId,[...stages])||(current&&canceledStage(current,stages)))return false;
 if(requiresArchiveRecall(task,stages))return true;
 if(archiveStage(current)&&missingArchiveRequirements(task).length>0)return true;
 const last=(task.history||[]).reduce<ProcessTask['history'][number]|undefined>((a,b)=>!a||Date.parse(b.timestamp)>Date.parse(a.timestamp)?b:a,undefined);
 return Boolean(current&&last?.id.startsWith('post-approval-return:')&&last.newStageName===current.name&&stageRecallBlocks(task,current).length);
}
export function planStageRecall(task:ProcessTask,stages:readonly Stage[]){
 const current=stages.find(s=>s.id===task.currentStageId);
 if(!current)throw Error('Etapa atual não cadastrada: regularize o catálogo antes de recuar.');
 const ordered=[...stages].filter(s=>Number.isFinite(s.order)&&!canceledStage(s,stages)).sort((a,b)=>b.order-a.order);
 // A remessa pode existir fora de uma etapa Arquivo: nesse caso a etapa real
 // é a primeira candidata, sem inventar uma etapa intermediária.
 const virtualArchive=hasActualArchiveRecord(task)&&!archiveStage(current);
 const candidates=ordered.filter(s=>s.order<current.order||(virtualArchive&&s.id===current.id));
 const rejected:{stage:string;reasons:string[]}[]=[];
 for(const stage of candidates){
  const reasons=archiveStage(stage)?['Nova remessa ao Arquivo exige confirmação explícita.']:stageRecallBlocks(task,stage);
  if(reasons.length){rejected.push({stage:stage.name,reasons});continue;}
  return {target:stage,rejected,source:virtualArchive?'Arquivo (remessa registrada na etapa '+current.name+')':current.name};
 }
 throw Error('Nenhuma etapa anterior compatível encontrada. Confira a configuração das etapas.');
}
/** Transactional recall: never creates proof, waives a pending item or invents
 * an approval. Only the final destination starts a timer. */
export function regularizePostApproval(task:ProcessTask,stages:readonly Stage[],actor:Pick<User,'name'>,at:string,recallPreviouslyBlocked=false):ProcessTask{
 const recall=needsStageRecall(task,stages)||recallPreviouslyBlocked&&hasActualArchiveRecord(task);
 if(!afterApproval(task,stages)&&!recall)return task;
 let next=ensurePostApprovalPendings(task,at);
 if(!recall)return next;
 if((task.remittances||[]).some(r=>Date.parse(r.sentAt)>=Date.parse(at)))throw Error('Remessa simultânea ou futura: confira o processo.');
 const {target,rejected,source}=planStageRecall(next,stages);
 const missing=missingArchiveRequirements(task);
 const reason='RECUO AUTOMÁTICO — '+source+' → '+target.name+' | Motivo: '+(missing.join('; ')||'Remessa anterior irregular; novo encaminhamento obrigatório.')+(rejected.length?' | Etapas descartadas: '+rejected.map(r=>r.stage+' ('+r.reasons.join('; ')+')').join(' → '):'')+' | Pendências e pagamentos preservados.';
 const id='post-approval-return:'+task.id+':'+at;
 const system={id:'system-stage-recall',name:'Sistema FLOWTASK',role:'Sistema'};
 const before=stages.find(s=>s.id===task.currentStageId);
 const beforeSla=!isTaskSlaExempt(task,[...stages]);
 const pastCompletion=task.completionRegistration;
 next={...next,isArchived:false,archivedAt:undefined,archivedBy:undefined,archiveDestination:undefined,archiveNotes:undefined,completionRegistration:undefined,currentStageId:target.id,currentStageStartedAt:at,currentStageDeadlineAt:'',slaPause:undefined,
  pendings:(next.pendings||[]).map(p=>(isStatus52(p)||p.id===CAPYS_ID||p.id===PROCESS_FOLDER_PATH_PENDING_ID||p.id.startsWith(FINANCIAL_PENDING_PREFIX))&&!done(p)?{...p,stageId:target.id,stageName:target.name}:p),
  timers:(task.timers||[]).map(t=>t.status==='em_andamento'?{...t,status:'concluido_sem_afericao' as const,endedAt:at,endedBy:system.name,elapsedMs:Math.max(0,Date.parse(at)-(Date.parse(t.startedAt)||Date.parse(at))),reason}:t),
  history:[{id,timestamp:at,user:system.name,previousStageName:before?.name||task.currentStageId,newStageName:target.name,reason,comment:reason},...(task.history||[])],
  comments:appendStageTransitionComment(task,id,target.name,system,at,reason),
  auditLogs:[{id:'audit-'+id,taskId:task.id,processNumber:task.processNumber,timestamp:at,user:system.name,action:'Recuo automático por requisitos pendentes',previousValue:source,newValue:target.name,details:JSON.stringify({reason,executedBy:actor.name,archivedAt:task.archivedAt,archivedBy:task.archivedBy,archiveDestination:task.archiveDestination,archiveNotes:task.archiveNotes,completionRegistration:pastCompletion,priorHadSla:beforeSla})},...(task.auditLogs||[])]};
 next=synchronizeApprovalForwardingPending(next,stages,at,task);
 if(!isTaskSlaExempt(next,[...stages]))next={...next,currentStageDeadlineAt:addWorkingMs(at,SLA_MS).toISOString()};
 if(!isFormalFinalStage(target))next={...next,timers:[...(next.timers||[]),{id:id+':timer',stageId:target.id,stageName:target.name,startedAt:at,deadlineAt:next.currentStageDeadlineAt,status:'em_andamento',elapsedMs:0,previousStageName:before?.name}]};
 return next;
}
