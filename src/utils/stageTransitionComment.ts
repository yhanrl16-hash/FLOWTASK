import type {CommentItem,ProcessTask} from '../types';

/** Comentário operacional gerado somente por uma transição efetiva.
 * O vínculo ao ID do histórico impede duplicidade em reprocessamentos.
 * A observação manual é armazenada separadamente e nunca substituída.
 */
export function stageTransitionCommentText(stageName:string):string{
 const name=stageName.trim().replace(/\s+/g,' ');
 if(!name)throw Error('Etapa de destino sem nome. Não é possível gerar comentário.');
 return 'PROCESSO ENCAMINHADO PARA '+name.toLocaleUpperCase('pt-BR')+'.';
}
export function automaticStageTransitionComment(
 historyId:string,stageName:string,actor:{id:string;name:string;role:string},timestamp:string,
):CommentItem{
 if(!historyId.trim())throw Error('Movimentação sem identificador de histórico.');
 return {
  id:'stage-auto-'+historyId,authorId:actor.id,authorName:actor.name,authorRole:actor.role,
  content:stageTransitionCommentText(stageName),createdAt:timestamp,isResolved:false,
 };
}
export function appendStageTransitionComment(
 task:Pick<ProcessTask,'comments'>,
 historyId:string,stageName:string,actor:{id:string;name:string;role:string},timestamp:string,
):CommentItem[]{
 const automatic=automaticStageTransitionComment(historyId,stageName,actor,timestamp);
 const previous=task.comments||[];
 return previous.some(entry=>entry.id===automatic.id)?previous:[automatic,...previous];
}
