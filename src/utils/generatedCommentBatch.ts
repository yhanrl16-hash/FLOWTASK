import type {CommentItem,ProcessTask,User} from '../types';

export type GeneratedTextEntry={model:string;content:string};

// Only explicitly identified generated process texts are singletons.
// Financial/payment models can represent separate transactions and remain independent.
const normalizeModel=(model:string)=>model.trim().normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLocaleLowerCase('pt-BR').replace(/\s+/g,' ');
export const isOfficialGeneratedModel=(model:string)=>normalizeModel(model)==='comentario oficial do processo';
const uniqueModel=(model:string):CommentItem['generatedCommentKey']=>{
 const normalized=normalizeModel(model);
 if(isOfficialGeneratedModel(model))return 'official';
 if(/^historico contabil\s*[—–-]\s*a pagar\s*\(36\)$/.test(normalized))return 'accounting-36';
 if(/^historico contabil\s*[—–-]\s*pago\s*\(24\)$/.test(normalized))return 'accounting-24';
 return undefined;
};
export function isGeneratedOfficialComment(comment:CommentItem){
 return comment.generatedCommentKey==='official'||/^official-stage-save-process(?:-|$)/.test(comment.id)||
  (/^generated-(?:batch|payment)-/.test(comment.id)&&/^\[COMENTÁRIO GERADO — Comentário oficial do processo\](?:\r?\n|$)/i.test(comment.content));
}
const persistedModel=(comment:CommentItem)=>{
 if(comment.generatedCommentKey)return comment.generatedCommentKey;
 if(isGeneratedOfficialComment(comment))return 'official';
 if(!/^generated-(?:batch|payment)-/.test(comment.id))return undefined;
 const model=/^\[COMENTÁRIO GERADO — (.+?)\](?:\r?\n|$)/.exec(comment.content)?.[1];
 return model?uniqueModel(model):undefined;
};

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
 const keys=entries.map(entry=>uniqueModel(entry.model)||normalizeModel(entry.model));
 if(new Set(keys).size!==keys.length)
  throw new Error('Os modelos gerados precisam ter títulos diferentes.');
 let existing=[...(task.comments||[])];
 let changed=0;
 const comments=entries.flatMap((entry,index)=>{
  const key=uniqueModel(entry.model);
  const previous=key?existing.find(comment=>persistedModel(comment)===key):undefined;
  const content=key==='official'&&previous?.id.startsWith('official-stage-save-')?entry.content.trim():`[COMENTÁRIO GERADO — ${entry.model.trim()}]\n${entry.content.trim()}`;
  if(previous){
   if(previous.content!==content||previous.generatedCommentKey!==key){existing=existing.map(comment=>comment.id===previous.id?{...comment,generatedCommentKey:key,content,...(comment.content!==content?{editedAt:timestamp,editedBy:author.name,editedById:author.id}:{})}:comment);changed++;}
   return [];
  }
  changed++;
  return [{
  id:`${batchId}-${index}`,
  ...(key?{generatedCommentKey:key}:{}),
  authorName:author.name,
  authorId:author.id,
  authorRole:author.role,
  content,
  createdAt:timestamp,
  isResolved:false,
 }];
 });
 if(!changed)return task;
 return {
  ...task,
  comments:[...comments,...existing],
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
