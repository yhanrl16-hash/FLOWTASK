import type {ProcessTask,Stage} from '../types';
import {isTaskCanceled,isTaskCompletedOrFinal} from './sla';
import {isProcessInNavigationGroup} from './processNavigationCounts';
import {visibleProcessPendings} from './visibleProcessPendings';

export type SystemPendingNote={
 readonly id:'system-process-pendings';
 readonly kind:'pendings';
 readonly systemGenerated:true;
 readonly title:string;
 readonly content:string;
 readonly color:string;
 readonly count:number;
 readonly pendingCount:number;
 readonly category:'Pendências';
 readonly updatedAt:'';
};

export function buildSystemPendingNote(tasks:readonly ProcessTask[],stages:readonly Stage[],now=new Date()):SystemPendingNote{
 const catalog=[...stages];
 const seen=new Set<string>();
 const groups:string[]=[];
 let pendingCount=0;
 for(const task of tasks){
  if(!task.id||seen.has(task.id))continue;
  seen.add(task.id);
  if(task.isArchived||isTaskCanceled(task.currentStageId,catalog)||isTaskCompletedOrFinal(task.currentStageId,catalog)||isProcessInNavigationGroup(task,catalog,'archive'))continue;
  const items=visibleProcessPendings(task,catalog,now.toISOString());
  if(!items.length)continue;
  pendingCount+=items.length;
  const stage=catalog.find(s=>s.id===task.currentStageId)?.name;
  const identity='Processo: '+(task.processNumber||task.id)+(task.clientId?' | ID do cliente: '+task.clientId:'');
  groups.push((groups.length+1)+'. '+identity+(stage?' | Etapa: '+stage:'')+'\n'+items.map(item=>
   '   • '+(item.description?.trim()||'Pendência sem descrição')+(item.notes?.trim()?'\n      Detalhe: '+item.notes.trim():'')
   +(item.status==='em_andamento'?' (Em andamento)':'')).join('\n'));
 }
 return {id:'system-process-pendings',kind:'pendings',systemGenerated:true,title:'Pendências de processos',
  category:'Pendências',color:'#fef3c7',count:groups.length,pendingCount,updatedAt:'',
  content:groups.length?groups.join('\n\n'):'Nenhum processo ativo com pendências.'};
}
