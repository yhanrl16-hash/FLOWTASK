import {confirmedFinalizationComment} from './capysFinalizationComment';
import {isArchiveFinanceStageName} from './archiveStageCatalog';
import {buildFinalHandoffComment,isFinalCommentStage} from './finalHandoffComment';
import {stageRecordedContext} from './stageRecordedContext';
import type {CommentItem,ProcessTask,Stage} from '../types';
import {getAdministrativeRefund} from './refundDeductions';
import {resolvePaymentAllocations} from './paymentAllocations';

/** Comentário operacional gerado somente por uma transição efetiva.
 * O vínculo ao ID do histórico impede duplicidade em reprocessamentos.
 * No formulário individual, o texto do campo editável é a fonte do comentário.
 * Em lote, sem editor individual, usa-se a mensagem padrão.
 */
export function stageTransitionCommentText(stageName:string):string{
 const name=stageName.trim().replace(/\s+/g,' ');
 if(!name)throw Error('Etapa de destino sem nome. Não é possível gerar comentário.');
 return isFinalCommentStage({name})?'PROCESSO FINALIZADO':'PROCESSO ENCAMINHADO PARA '+name.toLocaleUpperCase('pt-BR')+'.';
}
/** Modelo técnico sugerido para aprovação, somente com dados do processo. */
export function isApprovalDestination(stage:Pick<Stage,'name'|'isApprovalStage'>|undefined):boolean{
 return Boolean(stage&&(stage.isApprovalStage||/aprova[çc][aã]o/i.test(stage.name)));
}
const safe=(value:unknown):string=>typeof value==='string'?value.trim():'';
/** Identifica envio ao Arquivo, sem confundir com qualquer mudança de etapa. */
export function isArchiveDestination(stageName:string):boolean{
 const name=stageName.normalize('NFD').replace(/[\u0300-\u036f]/g,'').trim().toUpperCase();
 return isArchiveFinanceStageName(stageName)||/^(?:ARQUIVO(?: GERAL)?|ARQUIVO & FINANCEIRO|ENCAMINHAD[OA] (?:AO|PARA) ARQUIVO(?: GERAL)?|ENCAMINHAD[OA] (?:AO|PARA) ARQUIVO & FINANCEIRO)$/.test(name);
}
const positive=(value:number|undefined)=>typeof value==='number'&&Number.isFinite(value)&&Math.round(value*100)>0;
const validDate=(value:string|undefined):string=>{
 if(!value||!/^\d{4}-\d{2}-\d{2}$/.test(value))return '';
 const [year,month,day]=value.split('-').map(Number);
 const d=new Date(Date.UTC(year,month-1,day));
 return d.getUTCFullYear()===year&&d.getUTCMonth()===month-1&&d.getUTCDate()===day?
  String(day).padStart(2,'0')+'/'+String(month).padStart(2,'0')+'/'+year:'';
};
function municipality(task:Partial<ProcessTask>):string{
 const normalized=(value:string)=>value.normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/\s+/g,' ').trim().toUpperCase();
 const choices=['CIDADE','MUNICIPIO','CIDADE DO EMPREENDIMENTO','MUNICIPIO DO EMPREENDIMENTO','CIDADE - UF','CIDADE/UF'];
 return safe(Object.entries(task.customFields||{}).find(([key,value])=>
  choices.includes(normalized(key))&&safe(value))?.[1]).toLocaleUpperCase('pt-BR');
}
function archivePaymentLine(kind:string,dateValue:string|undefined,processNumber:string|undefined):string{
 const date=validDate(dateValue),reference=safe(processNumber);
 if(date&&reference)return 'PAGAMENTO DE '+kind+' PARA O DIA '+date+' PROC\'S DE PGTO '+reference.toLocaleUpperCase('pt-BR');
 const missing=[!date?'DATA':'',!reference?'PROCESSO DE PAGAMENTO':''].filter(Boolean).join(' E ');
 return 'PAGAMENTO DE '+kind+' — '+missing+' PENDENTE(S) DE INFORMAÇÃO';
}
/** Sugestão de arquivo para valor de restituição POSITIVO, calculado do
 * processo e sem confundir IPTU histórico com débito comprovado.
 * Linhas de pagamento dependem de valores positivos e metadados reais.
 * Nenhum comentário histórico ou confirmação de etapa é alterado.
 */
function legacyArchivePaymentTemplate(task:Partial<ProcessTask>):string{
 const heading='PROCESSO ENCAMINHADO PARA ARQUIVO';
 if(!task.category)return heading;
 let refund:number|undefined,iptu:number|undefined,costs:number|undefined;
 try{
  const values=getAdministrativeRefund(task);
  refund=values.finalAmount;
  iptu=values.allocationRows.find(row=>row.number===1)?.amount;
  costs=values.allocationRows.find(row=>row.number===2)?.amount;
 }catch{return heading;}
 if(!positive(refund))return heading;
 const result=[heading];
 const schedules=resolvePaymentAllocations(task);
 const tax=positive(iptu),fees=positive(costs);
 if(tax&&fees){
  const first=schedules.iptu,second=schedules.costs;
  // Somente agrupar quando TODOS os dados indicarem a mesma programação.
  if(first?.paymentDate&&first.paymentDate===second?.paymentDate&&
    first.paymentProcessNumber&&first.paymentProcessNumber===second?.paymentProcessNumber){
   result.push(archivePaymentLine('IPTU E TAXAS',first.paymentDate,first.paymentProcessNumber));
  }else{
   result.push(archivePaymentLine('IPTU',first?.paymentDate,first?.paymentProcessNumber));
   result.push(archivePaymentLine('TAXAS',second?.paymentDate,second?.paymentProcessNumber));
  }
 }else if(tax)result.push(archivePaymentLine('IPTU',schedules.iptu?.paymentDate,schedules.iptu?.paymentProcessNumber));
 else if(fees)result.push(archivePaymentLine('TAXAS',schedules.costs?.paymentDate,schedules.costs?.paymentProcessNumber));
 if(safe(task.category))result.push('PROCESSO DE '+safe(task.category).toLocaleUpperCase('pt-BR'));
 const identity=[
  safe(task.clientId)?'ID: '+safe(task.clientId):'',
  safe(task.clientName).toLocaleUpperCase('pt-BR'),
  safe(task.quadra)?'QD '+safe(task.quadra).toLocaleUpperCase('pt-BR'):'',
  safe(task.lote)?'LT '+safe(task.lote).toLocaleUpperCase('pt-BR'):'',
  safe(task.loteamento||task.enterprise)?(s=>{
   const normalized=s.toLocaleUpperCase('pt-BR');
   return /^LOTEAMENTO\s/.test(normalized)?normalized:'LOTEAMENTO '+normalized;
  })(safe(task.loteamento||task.enterprise)):'',
  municipality(task),
 ].filter(Boolean);
 if(identity.length)result.push(identity.join(' - '));
 return result.join('\n\n');
}
export const archiveStageComment=buildFinalHandoffComment;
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
export const STAGE_COMMENT_TOKENS=['ETAPA','CATEGORIA','PRIORIDADE','ID_CLIENTE','NOME_CLIENTE','QUADRA','LOTE','EMPREENDIMENTO','CAMINHO','IDENTIFICACAO','PAGAMENTO_IPTU_TAXAS'] as const;
export const DEFAULT_STAGE_COMMENT_TEMPLATE='{ENCAMINHAMENTO}';
export const APPROVAL_STAGE_COMMENT_TEMPLATE=[
 '{ENCAMINHAMENTO}','',
 'PROCESSO DE {CATEGORIA}',
 'PRIORIDADE {PRIORIDADE}',
 '{IDENTIFICACAO}',
 'CAMINHO: "{CAMINHO}"'
].join('\n');
type StageCommentContext=Parameters<typeof stageApprovalTechnicalSuggestion>[0] &
 Partial<Pick<ProcessTask,'distratoData'|'adminCancellationData'|'agreementData'|'paymentAllocations'|'paymentDate'|'paymentProcessNumber'|'installmentMaintenance'|'paymentEntries'|'maintenancePayments'|'payment'|'pendings'|'approvals'|'approvalForwardedAt'|'id'|'processNumber'|'taskName'>>;
export function renderStageCommentTemplate(
 template:string,
 stage:Pick<Stage,'name'>,
 task:StageCommentContext,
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
  CAMINHO:safe(saved)||safe(localDocument),IDENTIFICACAO:identity,
  PAGAMENTO_IPTU_TAXAS:legacyArchivePaymentTemplate(task).split('\n\n')
   .filter(line=>line.startsWith('PAGAMENTO DE ')).join('\n')
 };
 const allowed=new Set([...STAGE_COMMENT_TOKENS,'ENCAMINHAMENTO']);
 return template.split(/\r?\n/).map(line=>{
  const keys=[...line.matchAll(/\{([A-Z_]+)\}/g)].map(match=>match[1]);
  if(keys.some(key=>!allowed.has(key)||!values[key]))return '';
  return line.replace(/\{([A-Z_]+)\}/g,(_,key:string)=>values[key]||'');
 }).join('\n').replace(/\n{3,}/g,'\n\n').trim();
}
export function stageTransitionSuggestion(
 stage:(Pick<Stage,'name'|'isApprovalStage'|'commentSuggestionTemplate'>&Partial<Stage>)|undefined,
 task:StageCommentContext,
):string{
 if(!stage?.name.trim())return '';
 // Campo ausente ou vazio mantém o comportamento padrão já aceito.
 const custom=stage.commentSuggestionTemplate?.trim();
 if(isArchiveDestination(stage.name))return confirmedFinalizationComment(task)?stageTransitionCommentText(stage.name):buildFinalHandoffComment(task);
 if(isFinalCommentStage(stage))return buildFinalHandoffComment(task,'finalizado');
 const template=custom||(isApprovalDestination(stage)?APPROVAL_STAGE_COMMENT_TEMPLATE:DEFAULT_STAGE_COMMENT_TEMPLATE);
 return [renderStageCommentTemplate(template,stage,task)||stageTransitionCommentText(stage.name),stageRecordedContext(stage,task)].filter(Boolean).join('\n\n');
}

/** Corrige somente o rodapé operacional conhecido, preservando observações manuais. */
export function finalStageCommentText(stage:Pick<Stage,'name'>&Partial<Stage>,content:string):string{
 if(!isFinalCommentStage(stage)||isArchiveDestination(stage.name))return content;
 return content.replace(/^PROCESSO ENCAMINHADO PARA (?:ARQUIVO E PAGAMENTO|PAGAMENTO|ARQUIVO|FINALIZADO|CONCLU[IÍ]DO)\.?\s*$/gim,'PROCESSO FINALIZADO');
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
 task:Pick<ProcessTask,'comments'> & Partial<ProcessTask>,
 historyId:string,stageName:string,actor:{id:string;name:string;role:string},timestamp:string,content?:string,
):CommentItem[]{
 const suggestion=!content?(isArchiveDestination(stageName)?(confirmedFinalizationComment(task)?stageTransitionCommentText(stageName):buildFinalHandoffComment(task)):isFinalCommentStage({name:stageName})?buildFinalHandoffComment(task,'finalizado'):[stageTransitionCommentText(stageName),stageRecordedContext({name:stageName},task)].filter(Boolean).join('\n\n')):undefined;
 const automatic=automaticStageTransitionComment(historyId,stageName,actor,timestamp,content?finalStageCommentText({name:stageName},content):suggestion);
 const previous=task.comments||[];
 return previous.some(entry=>entry.id===automatic.id)?previous:[automatic,...previous];
}
