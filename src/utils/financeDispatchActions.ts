import type {ProcessTask,Stage,User} from '../types';
import {allowsFinanceArchiveProtocol} from './documentMedium';
import {missingArchiveRequirements} from './postApprovalRequirements';
import {archiveNavigationBucket} from './archiveNavigation';
import {financeDispatchPaymentState,financeRemittances,financeDispatchBuckets,financeQueueRequested} from './financeDispatch';

export type FinanceDispatchExpectation={id:string;stageId:string;stageStartedAt:string;entryIds:string[]};
export const financeDispatchExpectation=(task:ProcessTask):FinanceDispatchExpectation=>({
 id:task.id,stageId:task.currentStageId,stageStartedAt:task.currentStageStartedAt||'',
 entryIds:financeRemittances(task).map(row=>row.id).sort()
});
export type FinanceQueueAction='copy'|'return';
const queueRequest=(task:ProcessTask,actor:Pick<User,'id'|'name'>,at:string,kind:FinanceQueueAction):ProcessTask['financeQueueRequest']=>({
 stageId:task.currentStageId,stageStartedAt:task.currentStageStartedAt||'',kind,at,byId:actor.id
});
export function applyFinanceQueueAction(task:ProcessTask,stages:Stage[],actor:Pick<User,'id'|'name'>,at:string,kind:FinanceQueueAction):ProcessTask{
 if(kind==='copy'){
  if(!allowsFinanceArchiveProtocol(task))throw Error('Processo digital não integra o protocolo de arquivo financeiro.');
  const bucket=archiveNavigationBucket(task,stages);
  if(!bucket)throw Error('O processo não pertence à Central de Arquivo.');
  if(bucket==='pending'&&missingArchiveRequirements(task).length)throw Error('Regularize os requisitos do Arquivo antes de criar a cópia financeira.');
  if(!financeDispatchPaymentState(task).complete)throw Error('Cadastre um pagamento positivo com número e data válidos antes de criar a cópia financeira.');
  if(financeDispatchBuckets([task],stages).sent.length)throw Error('O processo já foi encaminhado ao Financeiro. Use o retorno nessa aba.');
  if(financeQueueRequested(task))return task;
  return {...task,financeQueueRequest:queueRequest(task,actor,at,kind),
   auditLogs:[{id:'finance-copy-'+crypto.randomUUID(),taskId:task.id,processNumber:task.processNumber,timestamp:at,user:actor.name,action:'Cópia para fila financeira',details:'Vínculo com Financeiro criado sem duplicar cadastro, pagamento ou entrega ao Arquivo.'},...(task.auditLogs||[])]};
 }
 const canceled=financeRemittances(task);
 if(!canceled.length)throw Error('Não há encaminhamento financeiro para retornar.');
 const ids=new Set(canceled.map(row=>row.id));
 const exclusive=canceled.filter(row=>row.destination==='Depto Financeiro');
 const commentIds=exclusive.map(row=>'stage-auto-remittance-'+row.id);
 const deletedCommentIds=[...new Set([...(task.deletedCommentIds||[]),...commentIds])];
 // Uma remessa conjunta conserva integralmente a parte do Arquivo.
 const remittances=(task.remittances||[]).flatMap(row=>!ids.has(row.id)?[row]:row.destination==='Arquivo & Financeiro'?[{...row,destination:'Arquivo Geral' as const}]:[]);
 const archiveFields=task.archiveDestination==='Depto Financeiro'
  ?{isArchived:false,archivedAt:undefined,archivedBy:undefined,archiveDestination:undefined,archiveEffectiveDate:undefined,archiveNotes:undefined}:{};
 return {...task,...archiveFields,financeQueueRequest:queueRequest(task,actor,at,kind),remittances,deletedCommentIds,
  comments:(task.comments||[]).filter(row=>!commentIds.includes(row.id)),
  auditLogs:[{id:'finance-return-'+crypto.randomUUID(),taskId:task.id,processNumber:task.processNumber,timestamp:at,user:actor.name,action:'Retorno financeiro para pendente de envio',details:'Cancelamento apenas da remessa financeira. Protocolos anteriores: '+canceled.map(row=>row.batchId+' ('+(row.effectiveSentAt||row.sentAt)+')').join('; ')},...(task.auditLogs||[]).filter(row=>!(exclusive.some(entry=>entry.id===row.id)&&row.action==='Demanda encaminhada'))]};
}
