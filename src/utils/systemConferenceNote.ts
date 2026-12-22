import type {ProcessTask,Stage} from '../types';
import {generateGroupedProcessSummary} from './approvalProcessSummary';
import {registrationUserNoteLine} from './processRegistrationUser';
import {stageDockLists} from './stageDockRouting';

/** Nota virtual restaurada: a mesma fila confirmada da aba Conferência. */
export type SystemConferenceNote={
 readonly id:'system-approvals-conference';
 readonly kind:'conference';
 readonly systemGenerated:true;
 readonly title:string;
 readonly content:string;
 readonly color:string;
 readonly count:number;
 readonly updatedAt:'';
};
export function buildSystemConferenceNote(tasks:readonly ProcessTask[],stages:readonly Stage[],now=new Date()):SystemConferenceNote{
 const catalog=[...stages];
 const active=stageDockLists(tasks,catalog).conference;
 const heading='RESUMO DOS PROCESSOS EM CONFERÊNCIA';
 const content=generateGroupedProcessSummary(active,catalog,now,{
  heading,excludeRecorded:false,includePriorityEmoji:false,includeFolderPath:false,
  detailsForProcess:registrationUserNoteLine,
 });
 return {id:'system-approvals-conference',kind:'conference',systemGenerated:true,
  title:'Processos em conferência',color:'#bfdbfe',count:active.length,updatedAt:'',
  content:content||heading+'\n\nNenhum processo nesta situação.'};
}
