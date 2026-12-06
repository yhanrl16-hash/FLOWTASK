import type {ProcessTask,Stage} from '../types';
import {isTaskCanceled} from './sla';
import {hasActualArchiveRecord} from './myPendingTasks';
import {isArchiveStage} from './postApprovalRequirements';
import {isArchiveFinanceStage} from './archiveStageCatalog';
import {correctionStage} from './correctionNavigation';
import {isPaymentSchedulingStage} from './paymentStageHandoff';

export const DOCK_DESTINATIONS=[
 ['all_tasks','Processos'],['conference','Conferência'],['correction','Correção'],['approvals','Aprovação'],['payments','Controle de pagamento'],['archive','Arquivo'],['none','Não contabilizar']
] as const;
export type DockDestination=typeof DOCK_DESTINATIONS[number][0];
export type DockRoute=Exclude<DockDestination,'none'>;
export const validDockDestination=(v:unknown):v is DockDestination=>DOCK_DESTINATIONS.some(([id])=>id===v);
const norm=(v:string)=>v.normalize('NFD').replace(/[\u0300-\u036f]/g,'').trim().toLowerCase();
export function lockedStageDestination(stage:Stage,stages:Stage[]):DockDestination|undefined{
 if(isTaskCanceled(stage.id,stages)||/^(?:processo )?cancelad[oa]s?$/.test(norm(stage.name)))return 'none';
 if(isArchiveStage(stage)||isArchiveFinanceStage(stage))return 'archive';
}
export function defaultStageDestination(stage:Stage,stages:Stage[]):DockDestination{
 const locked=lockedStageDestination(stage,stages);if(locked)return locked;
 const name=norm(stage.name),groups=new Set([stage.sidebarGroup,...(stage.sidebarGroups||[])]);
 if(correctionStage(stage.name))return 'correction';
 if(stage.id==='stage-2'||/^(?:em conferencia|conferencia(?: tecnica)?|em revisao|revisao tecnica)$/.test(name))return 'conference';
 if(stage.isFinal||groups.has('completed'))return 'all_tasks';
 if(isPaymentSchedulingStage(stage)||stage.isPaymentStage||groups.has('payments'))return 'payments';
 if(stage.isApprovalStage||groups.has('approvals')||['stage-5','stage-6'].includes(stage.id)||/^(?:processo )?aprovad[oa]s?$/.test(name))return 'approvals';
 return 'all_tasks';
}
export function stageDockDestination(stage:Stage,stages:Stage[]):DockDestination{
 return lockedStageDestination(stage,stages)??(validDockDestination(stage.dockDestination)?stage.dockDestination:defaultStageDestination(stage,stages));
}
/** One owner per process. Archive evidence overrides the stage; historical approval/payment records never route a task. */
export function processDockDestination(task:ProcessTask,stages:Stage[]):DockDestination{
 const stage=stages.find(s=>s.id===task.currentStageId);
 if(isTaskCanceled(task.currentStageId,stages)||(stage&&lockedStageDestination(stage,stages)==='none'))return 'none';
 if(hasActualArchiveRecord(task)||task.isArchived===true)return 'archive';
 return stage?stageDockDestination(stage,stages):'all_tasks';
}
export function stageDockLists(tasks:readonly ProcessTask[],stages:Stage[]):Record<DockDestination,ProcessTask[]>{
 const result=Object.fromEntries(DOCK_DESTINATIONS.map(([id])=>[id,[]])) as Record<DockDestination,ProcessTask[]>;
 const seen=new Set<string>();
 for(const task of tasks){if(!task.id||seen.has(task.id))continue;seen.add(task.id);result[processDockDestination(task,stages)].push(task);}
 return result;
}
