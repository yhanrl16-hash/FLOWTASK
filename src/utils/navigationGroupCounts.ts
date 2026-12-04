import {matchesDashboardStage} from './dashboardMetrics';
import type {ProcessTask,Stage} from '../types';
import {getMyPendingTasks} from './myPendingTasks';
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
 const lists:Record<string,ProcessTask[]>={all_tasks:tasks.filter(task=>!sentIds.has(task.id)),conference:tasks.filter(t=>matchesDashboardStage(t,stages,'__conferencia',now)),my_tasks:getMyPendingTasks(tasks,assignee,stages),correction:correctionProcesses(tasks,stages),approvals:[...approval.pending,...approval.sent,...approval.approved],payments:getProcessesInNavigationGroup(tasks,stages,'payments'),completed:getProcessesInNavigationGroup(tasks,stages,'completed'),archive:[...archive.pending,...archive.sent]};
 if(clockReady)lists.overdue=getOverdueProcesses(tasks,stages,now);
 const stageMap=new Map(stages.map(s=>[s.id,s]));
 for(const stage of stages)for(const category of stage.sidebarGroups?.length?stage.sidebarGroups:stage.sidebarGroup?[stage.sidebarGroup]:[]){if(category)lists['category:'+encodeURIComponent(category)]??=[];}
 for(const task of tasks){
  const stage=stageMap.get(task.currentStageId);
  for(const category of new Set(stage?.sidebarGroups?.length?stage.sidebarGroups:stage?.sidebarGroup?[stage.sidebarGroup]:[])){
   if(category)(lists['category:'+encodeURIComponent(category)]??=[]).push(task);
  }
 }
 return lists;
}
export function navigationGroupCount(ids:readonly string[],lists:Record<string,ProcessTask[]>):number|undefined{
 const included=ids.filter(id=>Object.hasOwn(lists,id)).map(id=>lists[id]);
 return included.length?distinctNavigationCount(included):undefined;
}
