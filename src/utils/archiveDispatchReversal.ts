import type {ProcessTask,User} from '../types';
import {activeArchiveRemittance} from './myPendingTasks';

const archiveDestination=(destination:string)=>destination==='Arquivo Geral'||destination==='Arquivo & Financeiro';
const activeArchiveEntries=(task:ProcessTask)=>(task.remittances||[]).filter(row=>archiveDestination(row.destination)&&Number.isFinite(Date.parse(row.sentAt))&&(!Number.isFinite(Date.parse(task.currentStageStartedAt))||Date.parse(row.sentAt)>=Date.parse(task.currentStageStartedAt)));
export type ArchiveDispatchExpectation={id:string;stageId:string;entryIds:string[]};
export const archiveDispatchExpectation=(task:ProcessTask):ArchiveDispatchExpectation=>({id:task.id,stageId:task.currentStageId,entryIds:activeArchiveEntries(task).map(row=>row.id).sort()});
/** Remove a entrega vigente ao Arquivo, preservando remessas financeiras e dados de outros módulos. */
export function reverseArchiveDispatch(task:ProcessTask,actor:Pick<User,'id'|'name'>,at:string):ProcessTask{
 if(!activeArchiveRemittance(task))throw Error('Não há envio ativo ao Arquivo para cancelar.');
 const canceled=activeArchiveEntries(task);
 const ids=new Set(canceled.map(row=>row.id));
 const commentIds=canceled.map(row=>'stage-auto-remittance-'+row.id);
 const deletedCommentIds=[...new Set([...(task.deletedCommentIds||[]),...commentIds])];
 const remittances=(task.remittances||[]).flatMap(row=>!ids.has(row.id)?[row]:row.destination==='Arquivo & Financeiro'?[{...row,destination:'Depto Financeiro' as const}]:[]);
 const keepFinance=task.archiveDestination==='Depto Financeiro';
 return {...task,remittances,archiveReturnPendingStageId:task.currentStageId,
  ...(keepFinance?{}:{isArchived:false,archivedAt:undefined,archivedBy:undefined,archiveEffectiveDate:undefined,archiveDestination:undefined,archiveNotes:undefined}),
  comments:(task.comments||[]).filter(row=>!commentIds.includes(row.id)),deletedCommentIds,
  auditLogs:[{id:'archive-return-'+crypto.randomUUID(),taskId:task.id,processNumber:task.processNumber,timestamp:at,user:actor.name,action:'Retorno para pendente de envio',details:'Cancelamento da entrega ao Arquivo.'},...(task.auditLogs||[]).filter(row=>!(ids.has(row.id)&&row.action==='Demanda encaminhada'))],
 };
}
