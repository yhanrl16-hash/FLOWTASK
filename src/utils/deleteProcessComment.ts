import type {CommentItem,ProcessTask,User} from '../types';

/**
 * Identifica autores pelo ID da conta, não apenas pelo nome exibido.
 * Comentários antigos sem authorId podem ser excluídos pelo administrador.
 */
export function canDeleteProcessComment(
  comment:CommentItem,
  actor:Pick<User,'id'|'role'>,
  replyId?:string,
):boolean{
  if(actor.role==='Administrador')return true;
  const target=replyId?comment.replies?.find(reply=>reply.id===replyId):comment;
  if(!target?.authorId || target.authorId!==actor.id)return false;
  // Não excluir respostas de outras pessoas ao remover o comentário pai.
  if(!replyId && comment.replies?.some(reply=>reply.authorId!==actor.id))return false;
  return true;
}

/** Exclui um comentário ou resposta, mantendo os demais e registrando a ação. */
export function deleteProcessComment(
  task:ProcessTask,
  commentId:string,
  actor:Pick<User,'id'|'name'|'role'>,
  replyId?:string,
):ProcessTask {
  const parent=task.comments.find(comment=>comment.id===commentId);
  if(!parent)throw Error('Comentário não encontrado. Atualize o processo.');
  if(replyId && !parent.replies?.some(reply=>reply.id===replyId)){
    throw Error('Resposta não encontrada. Atualize o processo.');
  }
  if(!canDeleteProcessComment(parent,actor,replyId)){
    throw Error('Você não possui permissão para excluir este comentário ou resposta.');
  }
  const comments=replyId
    ?task.comments.map(comment=>comment.id===commentId
      ?{...comment,replies:(comment.replies||[]).filter(reply=>reply.id!==replyId)}
      :comment)
    :task.comments.filter(comment=>comment.id!==commentId);
  const now=new Date().toISOString();
  return {
    ...task,
    comments,
    deletedCommentIds:[...new Set([...(task.deletedCommentIds||[]),replyId||commentId])],
    auditLogs:[{
      id:'aud-comment-delete-'+crypto.randomUUID(),
      taskId:task.id,
      processNumber:task.processNumber,
      timestamp:now,
      user:actor.name,
      action:replyId?'Resposta excluída':'Comentário excluído',
      details:replyId
        ?'Resposta '+replyId+' do comentário '+commentId+' excluída.'
        :'Comentário '+commentId+' excluído'+(parent.replies?.length
           ?' com '+parent.replies.length+' resposta(s).':'.'),
    },...(task.auditLogs||[])],
  };
}

/** Mantém as exclusões quando um editor envia uma cópia antiga do processo. */
export function mergeDeletedProcessComments(
  server:ProcessTask,
  incoming:ProcessTask,
):Pick<ProcessTask,'comments'|'deletedCommentIds'>{
  const deletedCommentIds=[...new Set([
    ...(server.deletedCommentIds||[]),
    ...(incoming.deletedCommentIds||[]),
  ])];
  const deleted=new Set(deletedCommentIds);
  const comments=(incoming.comments||[])
    .filter(comment=>!deleted.has(comment.id))
    .map(comment=>comment.replies
      ?{...comment,replies:comment.replies.filter(reply=>!deleted.has(reply.id))}
      :comment);
  return {comments,deletedCommentIds};
}
