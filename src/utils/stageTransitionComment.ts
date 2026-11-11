import type {CommentItem,ProcessTask,Stage} from '../types';

/** Comentário operacional gerado somente por uma transição efetiva.
 * O vínculo ao ID do histórico impede duplicidade em reprocessamentos.
 * No formulário individual, o texto do campo editável é a fonte do comentário.
 * Em lote, sem editor individual, usa-se a mensagem padrão.
 */
export function stageTransitionCommentText(stageName:string):string{
 const name=stageName.trim().replace(/\s+/g,' ');
 if(!name)throw Error('Etapa de destino sem nome. Não é possível gerar comentário.');
 return 'PROCESSO ENCAMINHADO PARA '+name.toLocaleUpperCase('pt-BR')+'.';
}
/** Modelo sugerido ao encaminhar para aprovação.
 * Nunca inventa caminho, documentos ou identificação ausentes no processo.
 * As notas manuais e o campo editável têm precedência sobre a sugestão.
 */
export function isApprovalDestination(stage:Pick<Stage,'name'|'isApprovalStage'>|undefined):boolean{
 return Boolean(stage&&(stage.isApprovalStage||/aprova[çc][aã]o/i.test(stage.name)));
}
const safe=(value:unknown):string=>typeof value==='string'?value.trim():'';
export function stageApprovalTechnicalSuggestion(task:Pick<ProcessTask,
 'category'|'priority'|'clientId'|'clientName'|'quadra'|'lote'|'loteamento'|'enterprise'|'companySpe'|'customFields'|'documents'>):string{
 const lines:string[]=[];
 if(safe(task.category))lines.push('PROCESSO DE DISTRATO '+safe(task.category).replace(/^DISTRATO\\s+/i,'').toLocaleUpperCase('pt-BR'));
 if(safe(task.priority))lines.push('PRIORIDADE '+safe(task.priority).toLocaleUpperCase('pt-BR'));
 const fields:string[]=[];
 if(safe(task.clientId))fields.push('ID: '+safe(task.clientId));
 if(safe(task.clientName))fields.push(safe(task.clientName).toLocaleUpperCase('pt-BR'));
 if(safe(task.quadra))fields.push('QD '+safe(task.quadra).toLocaleUpperCase('pt-BR'));
 if(safe(task.lote))fields.push('LT '+safe(task.lote).toLocaleUpperCase('pt-BR'));
 const project=safe(task.loteamento)||safe(task.enterprise)||safe(task.companySpe);
 if(project)fields.push(project.toLocaleUpperCase('pt-BR'));
 if(fields.length)lines.push(fields.join(' - '));
 // Só utiliza campos que explicitamente representam um caminho de arquivo.
 const pathKeys=new Set(['CAMINHO','CAMINHO DO ARQUIVO','CAMINHO DO DOCUMENTO','CAMINHO DOS DOCUMENTOS','CAMINHO DA PASTA']);
 const normalize=(value:string)=>value.normalize('NFD').replace(/[\\u0300-\\u036f]/g,'').trim().toUpperCase();
 const savedPath=Object.entries(task.customFields||{}).find(([key,value])=>pathKeys.has(normalize(key))&&safe(value))?.[1];
 const documentPath=!savedPath?(task.documents||[]).find(doc=>/^(?:[A-Za-z]:\\\\|\\\\\\\\)/.test(safe(doc.url)))?.url:undefined;
 const actualPath=safe(savedPath)||safe(documentPath);
 if(actualPath)lines.push('CAMINHO: "'+actualPath+'"');
 return lines.join('\\n');
}
export function stageTransitionSuggestion(
 stage:Pick<Stage,'name'|'isApprovalStage'>|undefined,
 task:Parameters<typeof stageApprovalTechnicalSuggestion>[0],
):string{
 if(!stage?.name.trim())return '';
 const heading=stageTransitionCommentText(stage.name);
 if(!isApprovalDestination(stage))return heading;
 const detail=stageApprovalTechnicalSuggestion(task);
 return detail?heading+'\\n\\n'+detail:heading;
}

export function automaticStageTransitionComment(
 historyId:string,stageName:string,actor:{id:string;name:string;role:string},timestamp:string,content?:string,
):CommentItem{
 if(!historyId.trim())throw Error('Movimentação sem identificador de histórico.');
 return {
  id:'stage-auto-'+historyId,authorId:actor.id,authorName:actor.name,authorRole:actor.role,
  content:content?.trim()||stageTransitionCommentText(stageName),createdAt:timestamp,isResolved:false,
 };
}
export function appendStageTransitionComment(
 task:Pick<ProcessTask,'comments'>,
 historyId:string,stageName:string,actor:{id:string;name:string;role:string},timestamp:string,content?:string,
):CommentItem[]{
 const automatic=automaticStageTransitionComment(historyId,stageName,actor,timestamp,content);
 const previous=task.comments||[];
 return previous.some(entry=>entry.id===automatic.id)?previous:[automatic,...previous];
}
