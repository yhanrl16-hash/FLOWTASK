import type {ProcessTask,Stage} from '../types';
import {isProcessInNavigationGroup} from './processNavigationCounts';
import {missingArchiveRequirements,needsStageRecall,isArchiveStage} from './postApprovalRequirements';
import {isFormalFinalStage} from './unilateralFinancialFinalization';
import {hasActualArchiveRecord} from './myPendingTasks';
import {isTaskCanceled} from './sla';

export const ARCHIVE_NAVIGATION_TABS=[
 {id:'pending',label:'Pendentes de envio'},
 {id:'sent',label:'Enviados'},
] as const;
export type ArchiveNavigationTab=typeof ARCHIVE_NAVIGATION_TABS[number]['id'];

export function archiveNavigationBucket(task:ProcessTask,stages:Stage[]):ArchiveNavigationTab|null{
 const stage=stages.find(s=>s.id===task.currentStageId);
 if(isTaskCanceled(task.currentStageId,stages)||/^(?:processo )?cancelad[oa]s?$/i.test(stage?.name.trim()||''))return null;
 if(isProcessInNavigationGroup(task,stages,'archive'))return 'sent';
 if(task.archiveReturnPendingStageId===task.currentStageId)return 'pending';
 // Uma tarefa na etapa Arquivo nunca deve desaparecer das duas subguias.
 // Sem evidência de envio, ou enquanto a regularização estiver pendente,
 // permanece visível em Pendentes, sem dispensar a validação de remessa.
 if(isArchiveStage(stage))return 'pending';
 if(needsStageRecall(task,stages))return null;
 if(hasActualArchiveRecord(task))return 'pending';
 if(task.isArchived||!stage||stage.isApprovalStage||stage.isPaymentStage)return null;
 const readyStage=isFormalFinalStage(stage)||isArchiveStage(stage);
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

/** Contador único do Arquivo: soma as duas subguias sem duplicar processos. */
export function archiveNavigationCount(tasks:readonly ProcessTask[],stages:Stage[]):number {
 const buckets=getArchiveNavigationBuckets(tasks,stages);
 return buckets.pending.length+buckets.sent.length;
}
