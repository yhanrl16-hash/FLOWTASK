import type {CommentItem} from '../types';

/** Orientação operacional: não representa confirmação nem execução automática no sistema externo. */
export const COMMISSION_SALE_CANCELLATION_OBSERVATION =
  'MARCAR NO SISTEMA A VENDA DA COMISSÃO COMO CANCELADA.';

export const COMMISSION_SALE_CANCELLATION_PREFIX = '[OBSERVAÇÃO APÓS APROVAÇÃO]';

/** Evita duplicar a mesma observação em aprovações repetidas. */
export function hasCommissionSaleCancellationObservation(comments:Pick<CommentItem,'content'>[]|undefined):boolean {
  return (comments||[]).some(item=>item.content.includes(COMMISSION_SALE_CANCELLATION_PREFIX));
}
