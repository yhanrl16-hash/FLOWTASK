import type {CommentItem,ProcessTask,User} from '../types';

export type CommentRemovalTarget={commentId:string;replyId?:string};

/** Comentários antigos não possuem ID de autor; apenas administradores podem excluí-los. */
export function canDeleteProcessComment(comment:CommentItem,actor:Pick<User,'id'|'role'>):boolean{
 return actor.role==='Administrador'||Boolean(comment.authorId&&actor.id===comment.authorId);
}

/** Remove só o item solicitado, sem alterar respostas ou comentários adjacentes. */
export function removeProcessComment(
 task:ProcessTask,
 target:CommentRemovalTarget,
 actor:Pick<User,'id'|'name'|'role'>,
 timestamp:string,
):ProcessTask{
 const parent=task.comments.find(item=>item.id===target.commentId);
 if(!parent)throw Error('Comentário não encontrado.');
 const selected=target.replyId
  ?parent.replies?.find(item=>item.id===target.replyId)
  :parent;
 if(!selected)throw Error('Resposta não encontrada.');
 if(!canDeleteProcessComment(selected,actor))throw Error('Somente o autor ou um administrador pode excluir este comentário.');
 const comments=target.replyId
  ?task.comments.map(item=>item.id===target.commentId?{
    ...item,replies:(item.replies||[]).filter(reply=>reply.id!==target.replyId),
   }:item)
  :task.comments.filter(item=>item.id!==target.commentId);
 return {...task,comments,auditLogs:[{
   id:'aud-delete-comment-'+crypto.randomUUID(),taskId:task.id,
   processNumber:task.processNumber,timestamp,user:actor.name,
   action:target.replyId?'Resposta Excluída':'Comentário Excluído',
   previousValue:target.replyId||target.commentId,
   details:'Exclusão confirmada pelo usuário. ID do item: '+(target.replyId||target.commentId)+
    (target.replyId?'; comentário pai: '+target.commentId:''),
  },...(task.auditLogs||[])]};
}
