import type {ProcessTask,Stage,User} from '../types';
import {configuredComment} from '../services/advancedSettings';
import {generateOfficialProcessComment,officialCommentBody} from './officialProcessComment';
import {financialCommentValues,renderProcessFinancialComment} from './financialCommentTemplates';
import {deriveProcessCommentSchedule} from './commentProcessBindings';
import {finalCommentText} from './finalCommentText';
import {isArchiveDestination,stageTransitionSuggestion} from './stageTransitionComment';
import {isFinalCommentStage} from './finalHandoffComment';
import {isGeneratedOfficialComment} from './generatedCommentBatch';

/** A atualização é parte do mesmo objeto persistido pelo formulário.
 * A identificação estável mantém um registro por etapa/visita, sem tocar nos comentários manuais. */
export function saveStageOfficialComment(task:ProcessTask,stage:Stage|undefined,actor:Pick<User,'id'|'name'|'role'>,timestamp:string):ProcessTask{
 if(!stage)throw Error('Etapa atual não identificada para salvar o comentário oficial.');
 const visit=task.history?.[0]?.id||task.currentStageStartedAt||'initial';
 const stageId='official-stage-save-'+stage.id+'-'+visit;
 const name=stage.name.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();
 const operational=isArchiveDestination(stage.name)||isFinalCommentStage(stage)||/pagamento|tesouraria|financeiro|liquidac/.test(name);
 const previous=operational
  ?(task.comments||[]).find(comment=>comment.id===stageId)
  :(task.comments||[]).find(isGeneratedOfficialComment)
   ||(task.comments||[]).find(comment=>comment.id===stageId)
   ||(task.comments||[]).find(comment=>comment.id.startsWith('official-stage-save-'+stage.id+'-'));
 const baseId=operational?stageId:'official-stage-save-process';
 const id=previous?.id||((task.deletedCommentIds||[]).includes(baseId)?baseId+'-'+timestamp:baseId);
 const raw=operational?stageTransitionSuggestion(stage,{...task,pendings:[]}):
  configuredComment(task,'process',generateOfficialProcessComment(task));
 const rendered=renderProcessFinancialComment(raw,financialCommentValues(task),{hasDueDates:deriveProcessCommentSchedule(task).hasDueDates});
 const automatic=finalCommentText(rendered.text,true);
 const body=operational?automatic:officialCommentBody(task,finalCommentText(task.editedProcessComments?.process?.content??automatic,true));
 if(!body.trim())throw Error('O comentário oficial da etapa está vazio.');
 const content=!operational&&previous&&/^generated-/.test(previous.id)?'[COMENTÁRIO GERADO — Comentário oficial do processo]\n'+body:body;
 if(previous?.content===content&&(operational||previous.generatedCommentKey==='official'))return task;
 const record={
  ...(previous||{id,authorId:actor.id,authorName:actor.name,authorRole:actor.role,createdAt:timestamp,isResolved:false}),
  ...(!operational?{generatedCommentKey:'official' as const}:{}),
  content,
  ...(previous&&previous.content!==content?{editedAt:timestamp,editedBy:actor.name,editedById:actor.id}:{}),
 };
 return {...task,comments:previous?task.comments.map(comment=>comment.id===id?{...comment,...record}:comment):[record,...(task.comments||[])]};
}
