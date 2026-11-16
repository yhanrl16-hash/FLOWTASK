import type {CommentItem,ProcessTask,User} from '../types';

/** Somente o autor autenticado ou o administrador pode editar o conteúdo.
 * Um comentário legado sem authorId não tem autoria verificável. */
export function canEditProcessComment(
  comment:CommentItem,actor:Pick<User,'id'|'role'>,replyId?:string
):boolean{
  const target=replyId?comment.replies?.find(reply=>reply.id===replyId):comment;
  if(!target)return false;
  return actor.role==='Administrador'||Boolean(target.authorId&&target.authorId===actor.id);
}

/** Atualiza somente o texto solicitado, preservando respostas, identidade e data original. */
export function editProcessComment(
  task:ProcessTask,commentId:string,actor:Pick<User,'id'|'name'|'role'>,
  previousContent:string,newContent:string,replyId?:string,
):ProcessTask {
  const parent=(task.comments||[]).find(item=>item.id===commentId);
  if(!parent)throw new Error('Comentário não encontrado. Atualize o processo.');
  const target=replyId?parent.replies?.find(item=>item.id===replyId):parent;
  if(!target)throw new Error('Resposta não encontrada. Atualize o processo.');
  if(!canEditProcessComment(parent,actor,replyId))
    throw new Error('Você não possui permissão para editar este comentário ou resposta.');
  if(target.content!==previousContent)
    throw new Error('Este comentário mudou em outra sessão. Recarregue o processo antes de salvar.');
  const content=newContent.trim();
  if(!content)throw new Error('O comentário não pode ficar vazio.');
  if(content.length>4000)throw new Error('O comentário deve ter no máximo 4.000 caracteres.');
  if(content===previousContent)return task;

  const timestamp=new Date().toISOString();
  const patch=(item:CommentItem):CommentItem=>({
    ...item,content,editedAt:timestamp,editedBy:actor.name,editedById:actor.id
  });
  const comments=task.comments.map(item=>item.id!==commentId?item:
    replyId?{...item,replies:item.replies?.map(reply=>reply.id===replyId?patch(reply):reply)}:
    patch(item)
  );
  return {
    ...task,comments,
    auditLogs:[{
      id:'aud-comment-edit-'+crypto.randomUUID(),
      taskId:task.id,processNumber:task.processNumber,timestamp,user:actor.name,
      action:replyId?'Resposta editada':'Comentário editado',
      previousValue:previousContent,newValue:content,
      details:replyId?'Resposta '+replyId+' do comentário '+commentId:'Comentário '+commentId
    },...(task.auditLogs||[])]
  };
}
