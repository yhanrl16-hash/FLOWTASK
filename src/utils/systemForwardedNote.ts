import type {ProcessTask,Stage} from '../types';
import {generateGroupedProcessSummary} from './approvalProcessSummary';
import {getApprovalNavigationBuckets} from './approvalNavigation';

export type SystemForwardedNote={
 readonly id:'system-approvals-forwarded';
 readonly kind:'forwarded';
 readonly systemGenerated:true;
 readonly title:string;
 readonly content:string;
 readonly color:string;
 readonly count:number;
 readonly updatedAt:'';
};

/** Encaminhados e ainda sem decisão: sem caminho do processo e sem usuário de cadastro. */
export function buildSystemForwardedNote(tasks:readonly ProcessTask[],stages:readonly Stage[],now=new Date()):SystemForwardedNote{
 const catalog=[...stages];
 const active=[...new Map(tasks.filter(t=>t.id&&!t.isArchived).map(t=>[t.id,t] as const)).values()];
 const sent=getApprovalNavigationBuckets(active,catalog,now).sent;
 const heading='RESUMO DOS PROCESSOS ENCAMINHADOS PARA APROVAÇÃO';
 return {id:'system-approvals-forwarded',kind:'forwarded',systemGenerated:true,title:'Processos encaminhados para aprovação',
  color:'#bfdbfe',count:sent.length,updatedAt:'',
  content:generateGroupedProcessSummary(sent,catalog,now,{heading,excludeRecorded:false,includePriorityEmoji:true,includeFolderPath:false})||heading+'\n\nNenhum processo nesta situação.'};
}
