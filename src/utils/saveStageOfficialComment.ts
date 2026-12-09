import type {ProcessTask,Stage,User} from '../types';
import {configuredComment} from '../services/advancedSettings';
import {generateOfficialProcessComment,officialCommentBody} from './officialProcessComment';
import {financialCommentValues,renderProcessFinancialComment} from './financialCommentTemplates';
import {deriveProcessCommentSchedule} from './commentProcessBindings';
import {finalCommentText} from './finalCommentText';
import {isArchiveDestination,stageTransitionSuggestion} from './stageTransitionComment';
import {isFinalCommentStage} from './finalHandoffComment';

/** A atualização é parte do mesmo objeto persistido pelo formulário.
 * A identificação estável mantém um registro por etapa/visita, sem tocar nos comentários manuais. */
export function saveStageOfficialComment(task:ProcessTask,stage:Stage|undefined,actor:Pick<User,'id'|'name'|'role'>,timestamp:string):ProcessTask{
 if(!stage)throw Error('Etapa atual não identificada para salvar o comentário oficial.');
 const visit=task.history?.[0]?.id||task.currentStageStartedAt||'initial';
 const baseId='official-stage-save-'+stage.id+'-'+visit;
 const id=(task.deletedCommentIds||[]).includes(baseId)?baseId+'-'+timestamp:baseId;
 const name=stage.name.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();
 const operational=isArchiveDestination(stage.name)||isFinalCommentStage(stage)||/pagamento|tesouraria|financeiro|liquidac/.test(name);
 const raw=operational?stageTransitionSuggestion(stage,{...task,pendings:[]}):
  configuredComment(task,'process',generateOfficialProcessComment(task));
 const rendered=renderProcessFinancialComment(raw,financialCommentValues(task),{hasDueDates:deriveProcessCommentSchedule(task).hasDueDates});
 const automatic=finalCommentText(rendered.text,true);
 const content=operational?automatic:officialCommentBody(task,finalCommentText(task.editedProcessComments?.process?.content??automatic,true));
 if(!content.trim())throw Error('O comentário oficial da etapa está vazio.');
 const previous=(task.comments||[]).find(comment=>comment.id===id);
 if(previous?.content===content)return task;
 const record={id,authorId:actor.id,authorName:actor.name,authorRole:actor.role,content,createdAt:previous?.createdAt||timestamp,isResolved:previous?.isResolved??false};
 return {...task,comments:previous?task.comments.map(comment=>comment.id===id?{...comment,...record}:comment):[record,...(task.comments||[])]};
}
