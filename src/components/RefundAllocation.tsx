import React from 'react';
import {getAdministrativeRefund} from '../utils/refundDeductions';
import {formatBRL} from '../utils/processCalculations';
import type {FinancialSummarySource} from '../utils/financialSummary';
import {NewBadge} from './NewBadge';
export function RefundAllocation({source}:{source:FinancialSummarySource}){
 const result=getAdministrativeRefund(source);
 return <section aria-label="Parcelamento do distrato: IPTU, custas e Provisionado" className="my-4 overflow-hidden rounded-lg border border-blue-200 bg-white"><h4 className="bg-blue-50 p-3 text-sm font-bold text-blue-950">Parcelamento do distrato<NewBadge feature="iptu-costs-client-allocation-v1" label="IPTU, custas e saldo do cliente"/></h4><table className="w-full text-xs"><thead className="bg-slate-50 text-left"><tr><th className="p-2">Parcela</th><th className="p-2">Destino</th><th className="p-2 text-right">Valor</th></tr></thead><tbody>{result.allocationRows.map(row=><tr key={row.number} className={row.number===3?'border-t bg-emerald-100 font-bold text-emerald-950':'border-t border-slate-100'}><td className="p-2">{row.number===3?'Última':`${row.number}ª`}</td><td className="p-2">{row.label}</td><td className="p-2 text-right tabular-nums">{formatBRL(row.amount)}</td></tr>)}</tbody></table><p className="p-3 text-[11px] text-slate-500">IPTU e custas já estão abatidos neste saldo. Não há novo desconto ao discriminar essas parcelas. Outros abatimentos, quando existentes, também reduzem o saldo do cliente.</p>{result.chargesAlreadyIncluded>0&&<p className="px-3 pb-3 text-[11px] text-blue-800">Débitos já incluídos na base: {formatBRL(result.chargesAlreadyIncluded)}. Valor antes dessas despesas: {formatBRL(result.allocationBase)}.</p>}</section>;
}
