import React from 'react';
import {buildFinancialSummary,FinancialSummarySource,FINANCIAL_SUMMARY_RULES} from '../utils/financialSummary';
import {formatBRL} from '../utils/processCalculations';
import {NewBadge} from './NewBadge';
type PaymentDetails = {date:string;process:string};
type Props = {
 source:FinancialSummarySource;
 paymentDetails?:PaymentDetails;
 onPaymentDetailsChange?:(details:PaymentDetails)=>void;
};
export function FinancialSummary({source,paymentDetails,onPaymentDetailsChange}:Props){
 const summary=buildFinancialSummary(source);
 const date=paymentDetails?.date??source.paymentDate??'';
 const paymentProcess=paymentDetails?.process??source.paymentProcessNumber??'';
 return <section className="space-y-4 rounded-xl border border-blue-200 bg-white p-4 shadow-sm" aria-label="Resumo final de receitas e provisionado"><h3 className="text-base font-bold text-blue-950">Resumo final de receitas e restituição<NewBadge feature="revenue-provisioned-summary-v1" label="Resumo por receita e provisionado"/></h3>
 <div className="overflow-x-auto"><table className="w-full text-xs"><thead className="bg-slate-100 text-left"><tr><th className="p-2">Composição do valor pago</th><th className="p-2 text-right">Valor</th></tr></thead><tbody>{summary.payments.map(p=><tr key={p.label} className="border-b border-slate-100"><td className="p-2">{p.label}</td><td className="p-2 text-right tabular-nums">{formatBRL(p.amount)}</td></tr>)}<tr className="bg-blue-50 font-bold"><td className="p-2">Total pago</td><td className="p-2 text-right">{formatBRL(summary.totalPaid)}</td></tr><tr><td className="p-2">Retenção ({summary.retentionPercentage}%)</td><td className="p-2 text-right">{formatBRL(summary.retained)}</td></tr><tr className="font-bold"><td className="p-2">Base do distrato antes dos abatimentos</td><td className="p-2 text-right">{formatBRL(summary.base)}</td></tr></tbody></table></div>
 <div className="overflow-x-auto"><table className="w-full min-w-[420px] text-xs"><thead className="bg-slate-100 text-left"><tr><th className="p-2">Receita / custa</th><th className="p-2">Período / tratamento</th><th className="p-2 text-right">Valor</th></tr></thead><tbody>{summary.revenueGroups.map(g=><React.Fragment key={g.key}>{g.items.map((item,i)=><tr key={i} className="border-b border-slate-100"><td className="p-2">{item.label}</td><td className="p-2">{item.period}<span className="block text-slate-500">{item.deduct?'Abate a restituição (descontos detalhados abaixo)':'Somente registro'}</span></td><td className="p-2 text-right">{formatBRL(item.amount)}</td></tr>)}<tr className="bg-blue-50 font-semibold"><td className="p-2" colSpan={2}>Subtotal: {g.label}</td><td className="p-2 text-right">{formatBRL(g.amount)}</td></tr></React.Fragment>)}{!summary.revenueGroups.length&&<tr><td colSpan={3} className="p-2 text-slate-500">Nenhuma receita adicional registrada.</td></tr>}<tr className="bg-slate-100 font-bold"><td colSpan={2} className="p-2">Total de receitas e custas registradas</td><td className="p-2 text-right">{formatBRL(summary.recordedTotal)}</td></tr></tbody></table></div>
 <div className="overflow-x-auto"><table className="w-full text-xs"><thead className="bg-slate-100 text-left"><tr><th className="p-2">Abatimentos efetivos</th><th className="p-2">Vencimento</th><th className="p-2 text-right">Valor</th></tr></thead><tbody>{summary.allocationRows.slice(0,2).map(item=><tr key={item.number}><td colSpan={2} className="p-2 font-semibold">{item.number}ª parcela — {item.label}</td><td className="p-2 text-right">{formatBRL(item.amount)}</td></tr>)}{summary.chargesAlreadyIncluded>0&&<tr><td colSpan={2} className="p-2">Já abatido na base — não descontar novamente</td><td className="p-2 text-right">− {formatBRL(summary.chargesAlreadyIncluded)}</td></tr>}{summary.installments.map((p,i)=><tr key={p.id||i} className="border-b"><td className="p-2">{p.installment||`Parcela ${i+1}`}{p.includedInCharges&&<span className="block text-[10px]">Já incluída no IPTU/custas — não abate novamente</span>}</td><td className="p-2">{p.dueDate?p.dueDate.split('-').reverse().join('/'):'Não informado'}</td><td className="p-2 text-right">{formatBRL(p.amount)}</td></tr>)}<tr><td colSpan={2} className="p-2">Outras receitas marcadas para desconto</td><td className="p-2 text-right">{formatBRL(summary.discountedRevenueTotal)}</td></tr><tr className="font-bold"><td colSpan={2} className="p-2">Total a descontar</td><td className="p-2 text-right">{formatBRL(summary.deductionsTotal)}</td></tr></tbody><tfoot className="bg-emerald-100 text-emerald-950"><tr><td className="p-3 font-bold">Última parcela — PROVISIONADO do cliente</td><td className="p-3">{summary.finalDueDate?summary.finalDueDate.split('-').reverse().join('/'):'Vencimento não informado'}</td><td className="p-3 text-right text-xl font-extrabold"><output aria-label="Provisionado final">{formatBRL(summary.provisioned)}</output></td></tr></tfoot></table></div>
 {(onPaymentDetailsChange||date||paymentProcess)&&
 <div className="rounded-lg border border-emerald-200 bg-emerald-50 p-2.5">
  <div className="grid grid-cols-2 gap-2 sm:gap-3">
   <label className="min-w-0 text-[11px] font-semibold text-emerald-950">Data de pagamento
    {onPaymentDetailsChange
      ? <input aria-label="Data de pagamento do provisionado" type="date" value={date}
          onChange={e=>onPaymentDetailsChange({date:e.target.value,process:paymentProcess})}
          className="mt-1 block w-full min-w-0 rounded-md border border-emerald-200 bg-white px-2 py-2 text-xs font-normal text-slate-900 focus:border-emerald-500 focus:outline-none" />
      : <span className="mt-1 block text-xs font-medium">{date?date.split('-').reverse().join('/'):'Não informada'}</span>}
   </label>
   <label className="min-w-0 text-[11px] font-semibold text-emerald-950">Processo de pagamento
    {onPaymentDetailsChange
      ? <input aria-label="Processo de pagamento do provisionado" type="text" maxLength={80} value={paymentProcess}
          placeholder="Nº do processo"
          onChange={e=>onPaymentDetailsChange({date,process:e.target.value})}
          className="mt-1 block w-full min-w-0 rounded-md border border-emerald-200 bg-white px-2 py-2 text-xs font-normal text-slate-900 focus:border-emerald-500 focus:outline-none" />
      : <span className="mt-1 block break-all text-xs font-medium">{paymentProcess||'Não informado'}</span>}
   </label>
  </div>
  {onPaymentDetailsChange&&<p className="mt-1.5 text-[10px] text-emerald-800">As informações serão salvas com o processo. Não alteram o valor provisionado nem confirmam automaticamente o pagamento.</p>}
 </div>}
 {summary.provisioned<0&&<p role="alert" className="text-sm font-bold text-rose-700">Saldo negativo: revise os abatimentos. Esse valor não pode ser salvo como devolução.</p>}
 <p className="text-xs text-slate-600">{FINANCIAL_SUMMARY_RULES.find(r=>r.id==='provisioned')?.formula} Consulte a memória completa em Regras e Cálculos.</p>
 </section>;
}
