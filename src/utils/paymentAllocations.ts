/**
 * Datas e referências de pagamento são metadados por alocação financeira.
 * Não são vencimentos, comprovantes de quitação nem elementos do cálculo.
 */
export type PaymentAllocationKey = 'iptu' | 'costs' | 'provisioned';
export type PaymentAllocationDetails = {
  paymentDate: string; // YYYY-MM-DD (quando informado)
  paymentProcessNumber: string;
  amount?: number; // Valor planejado, independente do cálculo da restituição
  scheduleConfirmed?: boolean; // Somente eventos confirmados aparecem no calendário
};
export type PaymentAllocations = Partial<Record<PaymentAllocationKey, PaymentAllocationDetails>>;

export const PAYMENT_ALLOCATION_KEYS: PaymentAllocationKey[] = ['iptu', 'costs', 'provisioned'];

/** Preserva cadastros antigos, que registravam apenas a última parcela. */
export function resolvePaymentAllocations(source: {
  paymentAllocations?: PaymentAllocations;
  paymentDate?: string;
  paymentProcessNumber?: string;
}): PaymentAllocations {
  const current = source.paymentAllocations || {};
  return {
    ...current,
    provisioned: current.provisioned || {
      paymentDate: source.paymentDate || '',
      paymentProcessNumber: source.paymentProcessNumber || '',
    },
  };
}

/** Retorna um novo objeto, mantendo as outras parcelas intactas. */
export function updatePaymentAllocation(
  allocations: PaymentAllocations,
  key: PaymentAllocationKey,
  details: PaymentAllocationDetails,
): PaymentAllocations {
  return {
    ...allocations,
    [key]: {
      paymentDate: details.paymentDate,
      paymentProcessNumber: details.paymentProcessNumber.slice(0, 80),
      amount: typeof details.amount==='number' && Number.isFinite(details.amount) && details.amount>=0 ? Math.round(details.amount*100)/100 : undefined,
      scheduleConfirmed: details.scheduleConfirmed===true,
    },
  };
}

/** Mantém os campos legados da última parcela para leitores anteriores. */
export function legacyProvisionedPayment(allocations: PaymentAllocations) {
  return {
    paymentDate: allocations.provisioned?.paymentDate || undefined,
    paymentProcessNumber: allocations.provisioned?.paymentProcessNumber.trim() || undefined,
  };
}
