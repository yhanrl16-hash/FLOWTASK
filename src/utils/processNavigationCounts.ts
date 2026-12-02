import {missingArchiveRequirements,isArchiveStage} from './postApprovalRequirements';
import {dashboardSlaBucket} from './dashboardMetrics';
import type {ProcessTask,Stage} from '../types';
import {isTaskCompletedOrFinal,isTaskCanceled} from './sla';
import {hasActualArchiveRecord,confirmedArchiveDelivery} from './myPendingTasks';
import {hasPaymentControlRecord} from './paymentEntries';

export type ProcessNavigationGroup='approvals'|'payments'|'completed'|'archive';

/** A transição confirmada para a etapa Arquivo é um encaminhamento operacional.
 * Exige a movimentação real no histórico da etapa vigente; uma simples
 * classificação importada ou configuração de menu não cria remessa fictícia. */
export function hasRecordedArchiveTransition(task:ProcessTask,stage:Stage|undefined):boolean{
 if(!stage||!isArchiveStage(stage))return false;
 const started=Date.parse(task.currentStageStartedAt||'');
 const normalize=(v:string|undefined)=>(v||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').trim().toLowerCase();
 const name=normalize(stage.name);
 return Number.isFinite(started)&&(task.history||[]).some(h=>Date.parse(h.timestamp)===started&&normalize(h.newStageName)===name&&normalize(h.previousStageName)!==name&&Boolean(normalize(h.previousStageName)));
}

/**
 * Fonte única da classificação por aba. sidebarGroups/sidebarGroup são
 * configurações de NAVEGAÇÃO, não comprovantes de aprovação ou conclusão.
 * Preserva o fallback das etapas legadas e as remessas compartilhadas.
 */
export function isProcessInNavigationGroup(
 task:ProcessTask,stages:readonly Stage[],group:ProcessNavigationGroup,
):boolean {
 const stage=stages.find(item=>item.id===task.currentStageId);
 const canceled=isTaskCanceled(task.currentStageId,[...stages])||/^(?:processo )?cancelad[oa]s?$/i.test(stage?.name.trim()||'');
 const recorded=!canceled&&(hasActualArchiveRecord(task)||hasRecordedArchiveTransition(task,stage));
 const blocked=recorded&&missingArchiveRequirements(task).length>0;
 const archived=recorded&&!blocked;
 if(group==='archive')return archived&&Boolean(confirmedArchiveDelivery(task));
 if(group==='completed'&&(archived||canceled))return false;
 if(group==='completed'&&(isArchiveStage(stage)||stage?.sidebarGroup==='archive'||stage?.sidebarGroups?.includes('archive')))return false;
 if(group==='payments')return !canceled&&hasPaymentControlRecord(task);
 if(stage?.sidebarGroups?.length)return stage.sidebarGroups.includes(group);
 if(stage?.sidebarGroup)return stage.sidebarGroup===group;
 if(group==='approvals')return Boolean(stage?.isApprovalStage||['stage-5','stage-6'].includes(task.currentStageId));
 if(group==='completed')return isTaskCompletedOrFinal(task.currentStageId,[...stages]);
 return false;
}

export function getProcessesInNavigationGroup(
 tasks:readonly ProcessTask[],stages:readonly Stage[],group:ProcessNavigationGroup,
):ProcessTask[]{
 return tasks.filter(task=>isProcessInNavigationGroup(task,stages,group));
}

/** Agrupa apenas para apresentação, sem modificar etapas, remessas ou status. */
export function getUnifiedArchiveProcesses(tasks:readonly ProcessTask[],stages:readonly Stage[]):ProcessTask[]{
 return tasks.filter(task=>isProcessInNavigationGroup(task,stages,'archive'));
}

/** O indicador de vencimento e a lista filtrada consultam o mesmo SLA real. */
export function isProcessOverdue(task:ProcessTask,stages:Stage[],now:Date):boolean {
 return dashboardSlaBucket(task,stages,now)==='prazo_vencido';
}

export function getOverdueProcesses(
 tasks:readonly ProcessTask[],stages:Stage[],now:Date,
):ProcessTask[]{
 return tasks.filter(task=>isProcessOverdue(task,stages,now));
}
