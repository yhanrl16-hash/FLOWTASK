import React from 'react';
import {getAdministrativeRefund} from '../utils/refundDeductions';
import {administrativeChargeSummary} from '../utils/administrativeCharges';
import {formatBRL} from '../utils/processCalculations';
import type {FinancialSummarySource} from '../utils/financialSummary';
import {NewBadge} from './NewBadge';

export function RefundAllocation({source}:{source:FinancialSummarySource}){
 const result=getAdministrativeRefund(source);
 const fiscal=administrativeChargeSummary(source.adminCancellationData||{});
 const rows=result.allocationRows.filter(row=>row.number===3||Math.round(row.amount*100)!==0);
 const existingDistratoIptu=source.distratoData?.outstandingIptuAmount||0;
 return <section aria-label="Parcelamento do distrato: IPTU, custas e Provisionado" className="my-4 overflow-hidden rounded-lg border border-blue-200 bg-white">
  <h4 className="bg-blue-50 p-3 text-sm font-bold text-blue-950">Parcelamento do distrato<NewBadge feature="iptu-costs-client-allocation-v1" label="IPTU, custas e saldo do cliente"/></h4>
  {fiscal.unverifiedLegacyIptu&&<div role="alert" className="border-b border-amber-300 bg-amber-50 p-3 text-xs text-amber-950">
   <strong>IPTU antigo não discriminado: {formatBRL(fiscal.legacyIptuAmount)} — não confirmado.</strong>
   <p className="mt-1">O valor foi localizado no registro histórico, mas não há lançamentos por exercício ou cálculo que o comprove. Não aparece como parcela de IPTU neste quadro. Confira-o no Cancelamento ADM antes de aprovar o pagamento.</p>
   {result.importedFinancials&&<p className="mt-1 font-semibold">A restituição original importada permanece preservada e pode conter abatimentos anteriores. Confira o extrato antes de decidir o valor final.</p>}
  </div>}
  {existingDistratoIptu>0&&<p className="border-b border-indigo-200 bg-indigo-50 px-3 py-2 text-xs text-indigo-950">O Distrato também registra {formatBRL(existingDistratoIptu)} de IPTU na composição contratual. Esse valor não é um lançamento novo da tabela por exercício.</p>}
  <table className="w-full text-xs">
   <thead className="bg-slate-50 text-left"><tr><th className="p-2">Parcela</th><th className="p-2">Destino</th><th className="p-2 text-right">Valor</th></tr></thead>
   <tbody>{rows.map((row,index)=><tr key={row.number} className={row.number===3?'border-t bg-emerald-100 font-bold text-emerald-950':'border-t border-slate-100'}>
    <td className="p-2">{row.number===3?'Saldo final':`${index+1}ª`}</td>
    <td className="p-2">{row.label}</td>
    <td className="p-2 text-right tabular-nums">{formatBRL(row.amount)}</td>
   </tr>)}</tbody>
  </table>
  <p className="p-3 text-[11px] text-slate-500">Somente encargos confirmados aparecem como parcelas. Os encargos considerados já estão refletidos no saldo, sem desconto duplicado. Outros abatimentos cadastrados também podem reduzir a restituição.</p>
  {result.chargesAlreadyIncluded>0&&<p className="px-3 pb-3 text-[11px] text-blue-800">Débitos já incluídos na base: {formatBRL(result.chargesAlreadyIncluded)}. Valor antes dessas despesas: {formatBRL(result.allocationBase)}.</p>}
 </section>;
}
