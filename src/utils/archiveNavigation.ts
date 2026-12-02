import type {ProcessTask,Stage} from '../types';
import {isProcessInNavigationGroup} from './processNavigationCounts';
import {missingArchiveRequirements,needsStageRecall} from './postApprovalRequirements';
import {isFormalFinalStage} from './unilateralFinancialFinalization';
import {isTaskCanceled} from './sla';

export const ARCHIVE_NAVIGATION_TABS=[
 {id:'pending',label:'Pendentes de envio'},
 {id:'sent',label:'Enviados'},
] as const;
export type ArchiveNavigationTab=typeof ARCHIVE_NAVIGATION_TABS[number]['id'];

export function archiveNavigationBucket(task:ProcessTask,stages:Stage[]):ArchiveNavigationTab|null{
 const stage=stages.find(s=>s.id===task.currentStageId);
 if(isTaskCanceled(task.currentStageId,stages)||/^(?:processo )?cancelad[oa]s?$/i.test(stage?.name.trim()||''))return null;
 if(needsStageRecall(task,stages))return null;
 if(isProcessInNavigationGroup(task,stages,'archive'))return 'sent';
 if(task.isArchived||!stage||stage.isApprovalStage||stage.isPaymentStage)return null;
 const readyStage=isFormalFinalStage(stage)||stage.sidebarGroup==='archive'||stage.sidebarGroups?.includes('archive');
 if(!readyStage||missingArchiveRequirements(task).length)return null;
 return 'pending';
}
export function getArchiveNavigationBuckets(tasks:readonly ProcessTask[],stages:Stage[]){
 const buckets:Record<ArchiveNavigationTab,ProcessTask[]>={pending:[],sent:[]};
 const seen=new Set<string>();
 for(const task of tasks){
  if(!task.id||seen.has(task.id))continue;
  seen.add(task.id);
  const bucket=archiveNavigationBucket(task,stages);
  if(bucket)buckets[bucket].push(task);
 }
 return buckets;
}
