import type {CommentItem,ProcessTask,Stage} from '../types';

/** Orientação operacional: não representa confirmação nem execução automática no sistema externo. */
export const COMMISSION_SALE_CANCELLATION_OBSERVATION =
  'MARCAR NO SISTEMA A VENDA DA COMISSÃO COMO CANCELADA.';

export const COMMISSION_SALE_CANCELLATION_PREFIX = '[OBSERVAÇÃO APÓS APROVAÇÃO]';

/** Evita duplicar a mesma observação em aprovações repetidas. */
export function hasCommissionSaleCancellationObservation(comments:Pick<CommentItem,'content'>[]|undefined):boolean {
  return (comments||[]).some(item=>item.content.includes(COMMISSION_SALE_CANCELLATION_PREFIX));
}

/**
 * A observação visual pertence exclusivamente às etapas explicitamente
 * marcadas como "Etapa de aprovação" no cadastro de etapas.
 * Aprovações no histórico e nomes de etapas não ativam o aviso em outras áreas.
 */
export function shouldShowCommissionObservationInStage(
 task:Pick<ProcessTask,'currentStageId'>,
 stages:readonly Stage[]
):boolean {
 return stages.some(stage=>stage.id===task.currentStageId&&stage.isApprovalStage===true);
}

/** Uma conclusão manual não equivale, por si só, a uma aprovação.
 * A última decisão expressa prevalece sobre decisões históricas.
 */
export function hasCurrentProcessApproval(
 task:Pick<ProcessTask,'approvals'|'currentStageId'>,
 stages:Stage[]
):boolean {
 const approvals=task.approvals||[];
 if(approvals.length){
  const latest=approvals.reduce((chosen,item)=>
   (Date.parse(item.decidedAt)||0)>=(Date.parse(chosen.decidedAt)||0)?item:chosen
  );
  return latest.decision==='aprovado';
 }
 const stage=stages.find(item=>item.id===task.currentStageId);
 return Boolean(stage && /^(aprovad[oa]s?|processo aprovado)$/i.test(stage.name.trim()));
}
