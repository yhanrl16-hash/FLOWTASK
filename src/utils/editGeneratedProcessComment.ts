import type {ProcessTask,User} from '../types';

export const MAX_EDITED_PROCESS_COMMENT_LENGTH=10000;

/** Comentários gerados têm fonte financeira automática; edições humanas são explícitas e auditadas. */
export function editGeneratedProcessComment(
 task:ProcessTask,model:string,actor:Pick<User,'id'|'name'>,
 expectedPrevious:string|undefined,newText:string|undefined,
 baseText:string
):ProcessTask{
 if(!/^(process|payment|financial:[a-zA-Z0-9_-]{1,100})$/.test(model))
  throw new Error('Modelo de comentário inválido.');
 const current=task.editedProcessComments?.[model]?.content;
 if(current!==expectedPrevious)
  throw new Error('O comentário foi alterado em outra sessão. Atualize o processo antes de salvar.');
 if(newText!==undefined && (!newText.trim()||newText.length>MAX_EDITED_PROCESS_COMMENT_LENGTH))
  throw new Error('Informe um comentário com até 10.000 caracteres.');
 const content=newText?.trim();
 if(content===current)return task;
 const values={...(task.editedProcessComments||{})};
 const stamp=new Date().toISOString();
 if(content===undefined)delete values[model];
 else values[model]={
  content,baseText,updatedAt:stamp,updatedById:actor.id,updatedByName:actor.name
 };
 return {
  ...task,editedProcessComments:values,
  auditLogs:[{
   id:'aud-custom-comment-'+crypto.randomUUID(),taskId:task.id,processNumber:task.processNumber,
   timestamp:stamp,user:actor.name,
   action:content===undefined?'Comentário personalizado restaurado':'Comentário personalizado editado',
   previousValue:current||'',newValue:content===undefined?baseText:content,
   details:'Modelo '+model+'. Os dados financeiros e cadastrais não foram alterados.'
  },...(task.auditLogs||[])]
 };
}
