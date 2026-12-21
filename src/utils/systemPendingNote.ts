import type {ProcessTask,Stage} from '../types';
import {isTaskCanceled,isTaskCompletedOrFinal} from './sla';
import {isProcessInNavigationGroup} from './processNavigationCounts';
import {exportCompletenessPendings} from './exportCompletenessPendings';
import {visibleProcessPendings} from './visibleProcessPendings';
import {registrationUserNoteLine} from './processRegistrationUser';

export type SystemPendingNote={
 readonly id:'system-process-pendings';
 readonly kind:'pendings';
 readonly systemGenerated:true;
 readonly title:string;
 readonly content:string;
 readonly groups:readonly string[];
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
  const inactive=task.isArchived||isTaskCanceled(task.currentStageId,catalog)||isTaskCompletedOrFinal(task.currentStageId,catalog)||isProcessInNavigationGroup(task,catalog,'archive');
  // A auditoria da planilha inclui toda a base exportada; pendências operacionais antigas permanecem excluídas dos inativos.
  const items=[...(inactive?[]:visibleProcessPendings(task,catalog,now.toISOString())),...exportCompletenessPendings(task,catalog,now)];
  if(!items.length)continue;
  pendingCount+=items.length;
  const stage=catalog.find(s=>s.id===task.currentStageId)?.name;
  const identity='ID da tarefa: '+task.id+(task.processNumber?' | Processo: '+task.processNumber:'')+(task.clientId?' | ID do cliente: '+task.clientId:'');
  groups.push((groups.length+1)+'. '+identity+(stage?' | Etapa: '+stage:'')+'\n   '+registrationUserNoteLine(task)+'\n'+items.map(item=>
   '   • '+(item.description?.trim()||'Pendência sem descrição')+(item.notes?.trim()?'\n      Detalhe: '+item.notes.trim():'')
   +(item.status==='em_andamento'?' (Em andamento)':'')).join('\n'));
 }
 return {id:'system-process-pendings',kind:'pendings',systemGenerated:true,title:'Pendências de processos',
  category:'Pendências',color:'#fef3c7',count:groups.length,pendingCount,updatedAt:'',
  groups,content:groups.length?groups.join('\n\n'):'Nenhum processo com pendências.'};
}
