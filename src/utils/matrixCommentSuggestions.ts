import type {ProcessCategory,Stage} from '../types';
import {STAGE_COMMENT_TOKENS,DEFAULT_STAGE_COMMENT_TEMPLATE,APPROVAL_STAGE_COMMENT_TEMPLATE,isApprovalDestination,isArchiveDestination} from './stageTransitionComment';
import {isFinalCommentStage} from './finalHandoffComment';
import {isPaymentSchedulingStage} from './paymentStageHandoff';

export type MatrixCommentMarker=typeof STAGE_COMMENT_TOKENS[number]|'ENCAMINHAMENTO';
export const MATRIX_COMMENT_MARKERS:readonly MatrixCommentMarker[]=['ENCAMINHAMENTO',...STAGE_COMMENT_TOKENS];
const recognized=new Set<string>(MATRIX_COMMENT_MARKERS);
export function templateMarkers(template:string):MatrixCommentMarker[]{
 return Array.from(new Set(Array.from(template.matchAll(/\{([A-Z_]+)\}/g),m=>m[1]))).filter((marker):marker is MatrixCommentMarker=>recognized.has(marker));
}
const typeGuidance:Record<ProcessCategory,string>={
 'Distrato Unilateral':'Identifique o cancelamento unilateral e o imóvel. IPTU e taxas somente quando aplicáveis aos registros do processo.',
 'Distrato Bilateral':'Identifique o cancelamento bilateral e o titular. Não presuma tributos, custas ou restituição.',
 'Acordo Jurídico':'Identifique o acordo judicial e o imóvel. Valores, parcelas e honorários devem vir dos dados registrados, não de texto fixo.'
};
export function suggestMatrixComment(category:ProcessCategory,stage:Stage){
 const name=stage.name.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();
 const special=isArchiveDestination(stage.name)||isFinalCommentStage(stage);
 const guidance=typeGuidance[category];
 const payment=Boolean(isPaymentSchedulingStage(stage)||/pagamento|tesouraria|financeiro|liquidac/.test(name));
 const approval=isApprovalDestination(stage);
 const recordedPayment=payment||/arquivo/.test(name);
 if(special)return {special:true,template:'',markers:[] as MatrixCommentMarker[],active:[] as MatrixCommentMarker[],optional:[] as MatrixCommentMarker[],guidance:guidance+' O sistema utiliza o comentário próprio de finalização/remessa, com identificação, valores e pagamentos registrados. O modelo de marcadores global não é utilizado nesta etapa.',activeTemplate:'',source:'Modelo específico de finalização/arquivo'};
 const lines=['{ENCAMINHAMENTO}','','PROCESSO DE {CATEGORIA}'];
 if(approval||/confer|revis|correc|assinatur|reprov/.test(name))lines.push('PRIORIDADE {PRIORIDADE}');
 lines.push('{IDENTIFICACAO}');
 if(approval||/confer|revis|assinatur|document/.test(name))lines.push('CAMINHO: "{CAMINHO}"');
 const template=lines.join('\n');
 const activeTemplate=stage.commentSuggestionTemplate?.trim()||(approval?APPROVAL_STAGE_COMMENT_TEMPLATE:DEFAULT_STAGE_COMMENT_TEMPLATE);
 const optional:MatrixCommentMarker[]=[];
 if(recordedPayment&&category!=='Acordo Jurídico')optional.push('PAGAMENTO_IPTU_TAXAS');
 const detail=recordedPayment?(category==='Acordo Jurídico'?' O contexto de pagamento registrado já é acrescentado pelo gerador. Não há marcador próprio de honorários ou parcelas do acordo.':' O contexto de pagamento já é acrescentado pelo gerador conforme a etapa; o marcador de IPTU/taxas é opcional e tem condições próprias.'):approval?' Utilize o caminho somente quando cadastrado e mantenha cada campo opcional em uma linha própria.':' O modelo sugere identificação e encaminhamento, sem declarar conferência, aprovação ou quitação.';
 return {special:false,template,markers:templateMarkers(template),active:templateMarkers(activeTemplate),optional,guidance:guidance+detail,activeTemplate,source:stage.commentSuggestionTemplate?.trim()?'Personalizado no catálogo global':'Padrão do catálogo global'};
}
