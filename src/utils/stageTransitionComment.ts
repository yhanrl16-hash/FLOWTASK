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
/** Modelo técnico sugerido para aprovação, somente com dados do processo. */
export function isApprovalDestination(stage:Pick<Stage,'name'|'isApprovalStage'>|undefined):boolean{
 return Boolean(stage&&(stage.isApprovalStage||/aprova[çc][aã]o/i.test(stage.name)));
}
const safe=(value:unknown):string=>typeof value==='string'?value.trim():'';
export function stageApprovalTechnicalSuggestion(task:Pick<ProcessTask,
 'category'|'priority'|'clientId'|'clientName'|'quadra'|'lote'|'loteamento'|'enterprise'|'companySpe'|'customFields'|'documents'>):string{
 const lines:string[]=[];
 if(safe(task.category)){
  const category=safe(task.category).toLocaleUpperCase('pt-BR');
  lines.push('PROCESSO DE '+category);
 }
 if(safe(task.priority))lines.push('PRIORIDADE '+safe(task.priority).toLocaleUpperCase('pt-BR'));
 const fields:string[]=[];
 if(safe(task.clientId))fields.push('ID: '+safe(task.clientId));
 if(safe(task.clientName))fields.push(safe(task.clientName).toLocaleUpperCase('pt-BR'));
 if(safe(task.quadra))fields.push('QD '+safe(task.quadra).toLocaleUpperCase('pt-BR'));
 if(safe(task.lote))fields.push('LT '+safe(task.lote).toLocaleUpperCase('pt-BR'));
 const project=safe(task.loteamento)||safe(task.enterprise)||safe(task.companySpe);
 if(project)fields.push(project.toLocaleUpperCase('pt-BR'));
 if(fields.length)lines.push(fields.join(' - '));
 // Nunca inventar caminho: somente um campo identificado ou caminho local cadastrado.
 const pathKeys=new Set(['CAMINHO','CAMINHO DO ARQUIVO','CAMINHO DO DOCUMENTO','CAMINHO DOS DOCUMENTOS','CAMINHO DA PASTA']);
 const normalize=(value:string)=>value.normalize('NFD').replace(/[\u0300-\u036f]/g,'').trim().toUpperCase();
 const savedPath=Object.entries(task.customFields||{}).find(([key,value])=>pathKeys.has(normalize(key))&&safe(value))?.[1];
 const documentPath=!savedPath?(task.documents||[]).find(doc=>/^(?:[A-Za-z]:\\|\\\\)/.test(safe(doc.url)))?.url:undefined;
 const actualPath=safe(savedPath)||safe(documentPath);
 if(actualPath)lines.push('CAMINHO: "'+actualPath+'"');
 return lines.join('\n');
}
/** Marcadores editáveis no cadastro da etapa. Um valor ausente remove a linha
 * onde aparece, evitando placeholders publicados como dados verdadeiros. */
export const STAGE_COMMENT_TOKENS=['ETAPA','CATEGORIA','PRIORIDADE','ID_CLIENTE','NOME_CLIENTE','QUADRA','LOTE','EMPREENDIMENTO','CAMINHO','IDENTIFICACAO'] as const;
export const DEFAULT_STAGE_COMMENT_TEMPLATE='{ENCAMINHAMENTO}';
export const APPROVAL_STAGE_COMMENT_TEMPLATE=[
 '{ENCAMINHAMENTO}','',
 'PROCESSO DE {CATEGORIA}',
 'PRIORIDADE {PRIORIDADE}',
 '{IDENTIFICACAO}',
 'CAMINHO: "{CAMINHO}"'
].join('\n');
export function renderStageCommentTemplate(
 template:string,
 stage:Pick<Stage,'name'>,
 task:Parameters<typeof stageApprovalTechnicalSuggestion>[0],
):string{
 const project=safe(task.loteamento)||safe(task.enterprise)||safe(task.companySpe);
 const identity=[
  safe(task.clientId)?'ID: '+safe(task.clientId):'',
  safe(task.clientName).toLocaleUpperCase('pt-BR'),
  safe(task.quadra)?'QD '+safe(task.quadra):'',
  safe(task.lote)?'LT '+safe(task.lote):'',
  project.toLocaleUpperCase('pt-BR')
 ].filter(Boolean).join(' - ');
 const pathKeys=new Set(['CAMINHO','CAMINHO DO ARQUIVO','CAMINHO DO DOCUMENTO','CAMINHO DOS DOCUMENTOS','CAMINHO DA PASTA']);
 const normalize=(v:string)=>v.normalize('NFD').replace(/[\u0300-\u036f]/g,'').trim().toUpperCase();
 const saved=Object.entries(task.customFields||{}).find(([k,v])=>pathKeys.has(normalize(k))&&safe(v))?.[1];
 const localDocument=!saved?(task.documents||[]).find(doc=>/^(?:[A-Za-z]:\\|\\\\)/.test(safe(doc.url)))?.url:undefined;
 const values:Record<string,string>={
  ENCAMINHAMENTO:stageTransitionCommentText(stage.name),
  ETAPA:stage.name.toLocaleUpperCase('pt-BR'),
  CATEGORIA:safe(task.category).toLocaleUpperCase('pt-BR'),
  PRIORIDADE:safe(task.priority).toLocaleUpperCase('pt-BR'),
  ID_CLIENTE:safe(task.clientId),
  NOME_CLIENTE:safe(task.clientName).toLocaleUpperCase('pt-BR'),
  QUADRA:safe(task.quadra),LOTE:safe(task.lote),
  EMPREENDIMENTO:project.toLocaleUpperCase('pt-BR'),
  CAMINHO:safe(saved)||safe(localDocument),IDENTIFICACAO:identity
 };
 const allowed=new Set([...STAGE_COMMENT_TOKENS,'ENCAMINHAMENTO']);
 return template.split(/\r?\n/).map(line=>{
  const keys=[...line.matchAll(/\{([A-Z_]+)\}/g)].map(match=>match[1]);
  if(keys.some(key=>!allowed.has(key)||!values[key]))return '';
  return line.replace(/\{([A-Z_]+)\}/g,(_,key:string)=>values[key]||'');
 }).join('\n').replace(/\n{3,}/g,'\n\n').trim();
}
export function stageTransitionSuggestion(
 stage:Pick<Stage,'name'|'isApprovalStage'|'commentSuggestionTemplate'>|undefined,
 task:Parameters<typeof stageApprovalTechnicalSuggestion>[0],
):string{
 if(!stage?.name.trim())return '';
 // Campo ausente ou vazio mantém o comportamento padrão já aceito.
 const custom=stage.commentSuggestionTemplate?.trim();
 const template=custom||(isApprovalDestination(stage)?APPROVAL_STAGE_COMMENT_TEMPLATE:DEFAULT_STAGE_COMMENT_TEMPLATE);
 return renderStageCommentTemplate(template,stage,task)||stageTransitionCommentText(stage.name);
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
