import {missingArchiveRequirements} from './postApprovalRequirements';
import {dashboardSlaBucket} from './dashboardMetrics';
import type {ProcessTask,Stage} from '../types';
import {calculateProcessSLA,isTaskCompletedOrFinal,isTaskSlaExempt} from './sla';
import {isRoutedTo} from './myPendingTasks';

export type ProcessNavigationGroup='approvals'|'payments'|'completed'|'archive';

/**
 * Fonte única da classificação por aba. sidebarGroups/sidebarGroup são
 * configurações de NAVEGAÇÃO, não comprovantes de aprovação ou conclusão.
 * Preserva o fallback das etapas legadas e as remessas compartilhadas.
 */
export function isProcessInNavigationGroup(
 task:ProcessTask,stages:readonly Stage[],group:ProcessNavigationGroup,
):boolean {
 const stage=stages.find(item=>item.id===task.currentStageId);
 if(group==='archive'&&missingArchiveRequirements(task).length)return false;
 if(group==='payments'&&isRoutedTo(task,'payments'))return true;
 if(group==='archive'&&(task.isArchived||isRoutedTo(task,'archive')))return true;
 if(stage?.sidebarGroups?.length)return stage.sidebarGroups.includes(group);
 if(stage?.sidebarGroup)return stage.sidebarGroup===group;
 if(group==='approvals')return Boolean(stage?.isApprovalStage||['stage-5','stage-6'].includes(task.currentStageId));
 if(group==='payments')return Boolean(stage?.isPaymentStage||['stage-8','stage-9','stage-10'].includes(task.currentStageId)||task.hasPayment);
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
 const isConcluded=(value:string)=>value.normalize('NFD').replace(/[\u0300-\u036f]/g,'').trim().toLowerCase()==='concluido';
 return tasks.filter(task=>{
  if(missingArchiveRequirements(task).length)return false;
  if(isProcessInNavigationGroup(task,stages,'archive')||isProcessInNavigationGroup(task,stages,'completed'))return true;
  const stage=stages.find(stage=>stage.id===task.currentStageId);
  return Boolean(stage&&(isConcluded(stage.sidebarGroup||'')||stage.sidebarGroups?.some(isConcluded)));
 });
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
