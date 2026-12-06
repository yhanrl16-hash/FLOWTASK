import {matchesDashboardStage} from './dashboardMetrics';
import type {ProcessTask,Stage} from '../types';
import {getMyPendingTasks,hasActualArchiveRecord} from './myPendingTasks';
import {isTaskCanceled} from './sla';
import {getOverdueProcesses,getProcessesInNavigationGroup} from './processNavigationCounts';
import {correctionProcesses} from './correctionNavigation';
import {getApprovalNavigationBuckets} from './approvalNavigation';
import {getArchiveNavigationBuckets} from './archiveNavigation';

/** Unique processes, never the sum of overlapping menu badges. */
export function distinctNavigationCount(lists:readonly (readonly Pick<ProcessTask,'id'>[])[]):number{
 return new Set(lists.flatMap(list=>list.map(task=>task.id).filter(Boolean))).size;
}
export function navigationProcessLists(tasks:ProcessTask[],stages:Stage[],assignee:string,now:Date,clockReady:boolean):Record<string,ProcessTask[]>{
 const approval=getApprovalNavigationBuckets(tasks,stages,now);
 const archive=getArchiveNavigationBuckets(tasks,stages);
 const sentIds=new Set(archive.sent.map(task=>task.id));
 const stageMap=new Map(stages.map(s=>[s.id,s]));
 // Historical payments and approvals remain available in their original views,
 // but closed processes must not inflate any operational navigation badge.
 const isCanceled=(task:ProcessTask)=>isTaskCanceled(task.currentStageId,stages)||/^(?:processo )?cancelad[oa]s?$/i.test(stageMap.get(task.currentStageId)?.name.trim()||'');
 const eligible=(task:ProcessTask)=>!isCanceled(task)&&!sentIds.has(task.id)&&!hasActualArchiveRecord(task);
 const lists:Record<string,ProcessTask[]>={all_tasks:tasks.filter(task=>!sentIds.has(task.id)),conference:tasks.filter(t=>matchesDashboardStage(t,stages,'__conferencia',now)),my_tasks:getMyPendingTasks(tasks,assignee,stages),correction:correctionProcesses(tasks,stages),approvals:[...approval.pending,...approval.sent,...approval.approved],payments:getProcessesInNavigationGroup(tasks,stages,'payments'),completed:getProcessesInNavigationGroup(tasks,stages,'completed'),archive:[...archive.pending,...archive.sent]};
 if(clockReady)lists.overdue=getOverdueProcesses(tasks,stages,now);
 for(const stage of stages)for(const category of stage.sidebarGroups?.length?stage.sidebarGroups:stage.sidebarGroup?[stage.sidebarGroup]:[]){if(category)lists['category:'+encodeURIComponent(category)]??=[];}
 for(const task of tasks){
  if(!eligible(task))continue;
  const stage=stageMap.get(task.currentStageId);
  for(const category of new Set(stage?.sidebarGroups?.length?stage.sidebarGroups:stage?.sidebarGroup?[stage.sidebarGroup]:[])){
   if(category)(lists['category:'+encodeURIComponent(category)]??=[]).push(task);
  }
 }
 // Archive keeps its own pending/sent count. Other lists count only eligible rows.
 for(const key of Object.keys(lists))if(key!=='archive')lists[key]=lists[key].filter(eligible);
 return lists;
}
export function navigationGroupCount(ids:readonly string[],lists:Record<string,ProcessTask[]>):number|undefined{
 const included=ids.filter(id=>Object.hasOwn(lists,id)).map(id=>lists[id]);
 return included.length?distinctNavigationCount(included):undefined;
}
