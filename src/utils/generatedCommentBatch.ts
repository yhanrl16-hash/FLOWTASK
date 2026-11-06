import type {ProcessTask,User} from '../types';

export type GeneratedTextEntry={model:string;content:string};

/** Pure, all-or-nothing operation: existing comments and audit history are preserved. */
export function appendGeneratedCommentBatch(
 task:ProcessTask,
 entries:ReadonlyArray<GeneratedTextEntry>,
 author:Pick<User,'id'|'name'|'role'>,
 timestamp:string,
 batchId:string,
):ProcessTask{
 if(entries.length===0||entries.length>20||!batchId.trim())
  throw new Error('Escolha de 1 a 20 textos válidos para registrar.');
 if(entries.some(entry=>!entry.model.trim()||!entry.content.trim()))
  throw new Error('Há um comentário gerado sem título ou conteúdo.');
 const keys=entries.map(entry=>entry.model.trim().toLocaleUpperCase('pt-BR'));
 if(new Set(keys).size!==keys.length)
  throw new Error('Os modelos gerados precisam ter títulos diferentes.');
 const comments=entries.map((entry,index)=>({
  id:`${batchId}-${index}`,
  authorName:author.name,
  authorId:author.id,
  authorRole:author.role,
  content:`[COMENTÁRIO GERADO — ${entry.model.trim()}]\n${entry.content.trim()}`,
  createdAt:timestamp,
  isResolved:false,
 }));
 return {
  ...task,
  comments:[...comments,...(task.comments||[])],
  auditLogs:[{
   id:'audit-'+batchId,
   taskId:task.id,
   processNumber:task.processNumber,
   timestamp,
   user:author.name,
   action:'Todos os comentários gerados salvos no histórico',
   details:`${entries.length} textos: ${entries.map(entry=>entry.model).join(' · ')}`,
  },...(task.auditLogs||[])],
 };
}
