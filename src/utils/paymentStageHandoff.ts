import type {Stage} from '../types';
import {isArchiveFinanceStage} from './archiveStageCatalog';

export type PaymentStageDetails = {
  /** Data prevista do pagamento, no formato YYYY-MM-DD. */
  paymentDate: string;
  /** Número do processo administrativo específico do pagamento. */
  paymentProcessNumber: string;
};

/** Etapas de previsão/execução de pagamento, não etapas de liquidação já realizada. */
export function isPaymentSchedulingStage(stage: Stage | undefined): boolean {
  if (!stage||isArchiveFinanceStage(stage)) return false;
  if (/(?:realizad[oa]|liquidad[oa]|finalizad[oa]|conclu[ií]d[oa]|efetuad[oa]|pago)/i.test(stage.name)) return false;
  return stage.isPaymentStage === true ||
    stage.sidebarGroup === 'payments' ||
    Boolean(stage.sidebarGroups?.includes('payments')) ||
    /pagamento|tesouraria/i.test(stage.name);
}

export function needsPaymentStageDetails(currentStageId: string, destination: Stage | undefined): boolean {
  return Boolean(destination && destination.id !== currentStageId && isPaymentSchedulingStage(destination));
}

/** Erro de validação, ou null quando as duas informações são utilizáveis. */
export function validatePaymentStageDetails(value: PaymentStageDetails): string | null {
  const date = value.paymentDate.trim();
  const process = value.paymentProcessNumber.trim();
  if (!date) return 'Informe a data prevista para o pagamento.';
  const parts = /^(\d{4})-(\d{2})-(\d{2})$/.exec(date);
  if (!parts) return 'Informe uma data de pagamento válida.';
  const year = Number(parts[1]), month = Number(parts[2]), day = Number(parts[3]);
  const parsed = new Date(Date.UTC(year, month - 1, day));
  if (parsed.getUTCFullYear() !== year || parsed.getUTCMonth() !== month - 1 || parsed.getUTCDate() !== day) {
    return 'A data prevista para o pagamento é inválida.';
  }
  if (!process) return 'Informe o número do processo de pagamento.';
  if (process.length > 120 || /[\u0000-\u001F\u007F]/.test(process)) {
    return 'O número do processo de pagamento deve ter até 120 caracteres, sem quebras de linha.';
  }
  return null;
}

export function paymentStageAuditDetails(value: PaymentStageDetails): string {
  const [year, month, day] = value.paymentDate.split('-');
  return 'Pagamento previsto em '+day+'/'+month+'/'+year+'; processo de pagamento: '+value.paymentProcessNumber.trim();
}
