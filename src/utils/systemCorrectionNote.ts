import type {PendingItem,ProcessTask,Stage} from '../types';
import {generateGroupedProcessSummary} from './approvalProcessSummary';
import {correctionProcesses} from './correctionNavigation';
import {visibleProcessPendings} from './visibleProcessPendings';
import {systemNoteShowsFolderPath,systemNoteRegistrationLine} from './systemNoteFieldPolicy';

export type SystemCorrectionNote={
 readonly id:'system-process-correction';
 readonly kind:'correction';
 readonly systemGenerated:true;
 readonly title:string;
 readonly category:'Pendências';
 readonly content:string;
 readonly color:string;
 readonly count:number;
 readonly pendingCount:number;
 readonly updatedAt:'';
};

const heading='RESUMO DOS PROCESSOS EM CORREÇÃO';
function pendingText(item:PendingItem):string{
 const description=item.description?.trim()||'Pendência sem descrição';
 const detail=item.notes?.trim();
 const status=item.status==='em_andamento'?' (Em andamento)':'';
 return '• '+description+status+(detail?'\n  Detalhe: '+detail.replace(/\r?\n/g,'\n  '):'');
}

/** Resumo virtual: mesma população ativa da guia de correções, mesmo formato
 * da aprovação, e somente as pendências operacionais visíveis na ficha. */
export function buildSystemCorrectionNote(tasks:readonly ProcessTask[],stages:readonly Stage[],now=new Date()):SystemCorrectionNote{
 const catalog=[...stages];
 const unique=[...new Map(tasks.filter(task=>task.id).map(task=>[task.id,task] as const)).values()];
 const active=correctionProcesses(unique,catalog);
 const itemsByTask=new Map(active.map(task=>[task.id,visibleProcessPendings(task,catalog,now.toISOString())] as const));
 const pendingCount=[...itemsByTask.values()].reduce((total,items)=>total+items.length,0);
 const content=generateGroupedProcessSummary(active,catalog,now,{
  heading,excludeRecorded:false,includePriorityEmoji:true,includeFolderPath:systemNoteShowsFolderPath('correction'),
  detailsForProcess:task=>{
   const stage=catalog.find(item=>item.id===task.currentStageId);
   const items=itemsByTask.get(task.id)||[];
   return systemNoteRegistrationLine('correction',task)+'\nETAPA ATUAL: '+(stage?.name||'Etapa não identificada').toLocaleUpperCase('pt-BR')
    +'\n\nPENDÊNCIAS IDENTIFICADAS:\n'+(items.length?items.map(pendingText).join('\n'):'Nenhuma pendência ativa registrada.');
  },
 });
 return {
  id:'system-process-correction',kind:'correction',systemGenerated:true,
  title:'Processos em correção',category:'Pendências',color:'#fed7aa',
  count:active.length,pendingCount,updatedAt:'',
  content:content||heading+'\n\nNenhum processo nesta situação.',
 };
}
