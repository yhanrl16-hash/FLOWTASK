import React from 'react';
import type {PaymentStageDetails} from '../utils/paymentStageHandoff';

interface PaymentStageFieldsProps {
  value: PaymentStageDetails;
  onChange: (value: PaymentStageDetails) => void;
}

/** Exibido apenas na transição para uma etapa que irá programar o pagamento. */
export function PaymentStageFields({value,onChange}:PaymentStageFieldsProps) {
  return <fieldset className="rounded-xl border border-sky-300 bg-sky-50 p-4 space-y-3">
    <legend className="px-1 text-xs font-bold text-sky-950">Dados para encaminhamento ao pagamento</legend>
    <p className="text-xs text-sky-900">Antes de avançar, informe quando o pagamento está previsto e o número do processo administrativo correspondente. Isso não confirma que o pagamento já foi realizado.</p>
    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
      <label className="block text-xs font-semibold text-slate-800">
        Data prevista do pagamento *
        <input type="date" aria-label="Data prevista do pagamento" required
          value={value.paymentDate}
          onChange={event=>onChange({...value,paymentDate:event.target.value})}
          className="mt-1 w-full rounded-lg border border-slate-300 bg-white p-2.5 text-sm text-slate-900"/>
      </label>
      <label className="block text-xs font-semibold text-slate-800">
        Número do processo de pagamento *
        <input type="text" aria-label="Número do processo de pagamento" required
          maxLength={120}
          value={value.paymentProcessNumber}
          onChange={event=>onChange({...value,paymentProcessNumber:event.target.value})}
          placeholder="Ex.: 2026/01234"
          className="mt-1 w-full rounded-lg border border-slate-300 bg-white p-2.5 text-sm text-slate-900 placeholder:text-slate-500"/>
      </label>
    </div>
  </fieldset>;
}
