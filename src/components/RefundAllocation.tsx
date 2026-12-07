import React from 'react';
import {getAdministrativeRefund} from '../utils/refundDeductions';
import {administrativeChargeSummary} from '../utils/administrativeCharges';
import {formatBRL} from '../utils/processCalculations';
import {confirmedImportedDistratoAllocation} from '../utils/confirmedImportedDistratoAllocation';
import {resolveMaintenanceFinancialAllocation} from '../utils/maintenanceAdminSynchronization';
import {canonicalDistratoAllocation} from '../utils/canonicalDistratoAllocation';
import type {FinancialSummarySource} from '../utils/financialSummary';
import {NewBadge} from './NewBadge';

export function RefundAllocation({source}:{source:FinancialSummarySource}){
 const result=getAdministrativeRefund(source);
 const fiscal=administrativeChargeSummary(source.adminCancellationData||{});
 // O distrato importado pode conter IPTU discriminado e fechamento próprio,
 // mesmo quando o CSV traz somente um saldo histórico agregado não confirmado.
 // Exibir a composição da origem fechada em centavos, sem reclassificar o CSV.
 const canonical=canonicalDistratoAllocation(source);
 const linked=canonical?undefined:resolveMaintenanceFinancialAllocation(source);
 const verified=canonical||linked?undefined:confirmedImportedDistratoAllocation(source);
 const rows=canonical||linked?result.allocationRows:verified?[
  {number:1,label:'IPTU em aberto — Tela de Distrato',amount:verified.iptu},
  {number:2,label:'Soma das custas — Tela de Distrato',amount:verified.costs},
  {number:3,label:'Saldo final a restituir — Tela de Distrato',amount:verified.provisioned},
 ]:result.allocationRows.filter(row=>row.number===3||Math.round(row.amount*100)!==0);
 const existingDistratoIptu=source.distratoData?.outstandingIptuAmount||0;
 const cents=(value:number|undefined)=>Math.round((value??0)*100);
 const differenceSource=canonical&&result.importedFinancials?{
   csvCosts:result.importedFinancials.costs,
   csvProvisioned:result.importedFinancials.provisioned,
   costs:canonical.costs,provisioned:canonical.provisioned,
 }:verified;
 const hasCsvDifference=Boolean(differenceSource&&
  (cents(differenceSource.csvCosts)!==cents(differenceSource.costs)||
   cents(differenceSource.csvProvisioned)!==cents(differenceSource.provisioned)));
 return <section aria-label="Parcelamento do distrato: IPTU, custas e Provisionado" className="my-4 overflow-hidden rounded-lg border border-blue-200 bg-white">
  <h4 className="bg-blue-50 p-3 text-sm font-bold text-blue-950">Parcelamento do distrato<NewBadge feature="iptu-costs-client-allocation-v1" label="IPTU, custas e saldo do cliente"/></h4>
  {fiscal.unverifiedLegacyIptu&&<div role="alert" className="border-b border-amber-300 bg-amber-50 p-3 text-xs text-amber-950">
   <strong>IPTU antigo não discriminado: {formatBRL(fiscal.legacyIptuAmount)} — não confirmado.</strong>
   <p className="mt-1">O valor histórico agregado não possui lançamento confirmado por exercício e não foi incluído como IPTU. {verified?'A segunda parcela apresentada abaixo utiliza exclusivamente o IPTU da Tela de Distrato com fechamento conferido; não transforma o histórico agregado em novo débito.':'Confira-o no Cancelamento ADM antes de aprovar o pagamento.'}</p>
   {result.importedFinancials&&<p className="mt-1 font-semibold">A restituição original importada permanece preservada e pode conter abatimentos anteriores. Confira o extrato antes de decidir o valor final.</p>}
  </div>}
  {canonical&&<p className="border-b border-indigo-300 bg-indigo-50 px-3 py-2 text-xs font-semibold text-indigo-950">Distribuição única da Tela de Distrato, conferida em centavos: 1ª IPTU, 2ª custas, 3ª saldo do titular. Nenhum valor é descontado duas vezes; o CSV e os lançamentos originais continuam disponíveis para auditoria.</p>}
  {linked&&<p className="border-b border-indigo-300 bg-indigo-50 px-3 py-2 text-xs font-semibold text-indigo-950">Valores de pagamento planejados na Manutenção de parcelas e sincronizados no Cancelamento ADM. A 1ª parcela é o IPTU previsto, a 2ª são custas previstas e o saldo final é a devolução; não confirma débito ou quitação. Os lançamentos financeiros originais permanecem disponíveis para auditoria.</p>}
  {canonical&&result.uncoveredCharges&&result.uncoveredCharges.total>0&&<p role="status" className="border-b border-amber-400 bg-amber-50 px-3 py-2 text-xs font-semibold text-amber-950">IPTU priorizado. Valores não cobertos pelo saldo: IPTU {formatBRL(result.uncoveredCharges.iptu)} · Custas {formatBRL(result.uncoveredCharges.costs)}. Restituição R$ 0,00.</p>}
  {existingDistratoIptu>0&&<p className="border-b border-indigo-200 bg-indigo-50 px-3 py-2 text-xs text-indigo-950">O Distrato também registra {formatBRL(existingDistratoIptu)} de IPTU na composição contratual. {canonical||verified?'O valor foi validado pelo fechamento da própria Tela de Distrato e aparece na 1ª parcela.':'Esse valor ainda não integra os encargos calculados; confira a divergência antes do pagamento.'} Não cria lançamento por exercício.</p>}
  {verified&&<p className="border-b border-sky-200 bg-sky-50 px-3 py-2 text-xs font-semibold text-sky-950">Discriminação da Tela de Distrato: {formatBRL(verified.iptu)} de IPTU + {formatBRL(verified.costs)} de custas + {formatBRL(verified.provisioned)} de saldo final = {formatBRL(verified.base)}. O total do CSV continua registrado separadamente.</p>}
  {hasCsvDifference&&differenceSource&&<p role="alert" className="border-b border-amber-300 bg-amber-50 px-3 py-2 text-xs text-amber-950">Conferir antes de autorizar pagamento: a Tela de Distrato informa custas de {formatBRL(differenceSource.costs)} e saldo de {formatBRL(differenceSource.provisioned)}, enquanto o CSV preserva {differenceSource.csvCosts===undefined?'custas não informadas':formatBRL(differenceSource.csvCosts)} de custas e {differenceSource.csvProvisioned===undefined?'provisionado não informado':formatBRL(differenceSource.csvProvisioned)} de provisionado. Os valores importados não foram sobrescritos.</p>}
  <table className="w-full text-xs">
   <thead className="bg-slate-50 text-left"><tr><th className="p-2">Parcela</th><th className="p-2">Destino</th><th className="p-2 text-right">Valor</th></tr></thead>
   <tbody>{rows.map(row=><tr key={row.number} className={row.number===3?'border-t bg-emerald-100 font-bold text-emerald-950':'border-t border-slate-100'}>
    <td className="p-2">{row.number===3?'Saldo final':`${row.number}ª`}</td>
    <td className="p-2">{row.label}</td>
    <td className="p-2 text-right tabular-nums">{formatBRL(row.amount)}</td>
   </tr>)}</tbody>
  </table>
  <p className="p-3 text-[11px] text-slate-500">{canonical?'A 1ª parcela corresponde ao IPTU da Tela de Distrato, a 2ª às custas e a 3ª ao restante do cliente. Dados históricos diferentes são sinalizados, não sobrescritos.':linked?'Valores planejados e espelhados da Manutenção, sem novos descontos automáticos ou confirmação de IPTU.':verified?'As parcelas acima discriminam o fechamento da Tela de Distrato, não são novos descontos nem significam que o CSV foi corrigido.':'Somente encargos confirmados aparecem como parcelas. Os encargos considerados já estão refletidos no saldo, sem desconto duplicado.'} Outros abatimentos cadastrados também podem reduzir a restituição.</p>
  {result.chargesAlreadyIncluded>0&&<p className="px-3 pb-3 text-[11px] text-blue-800">Débitos já incluídos na base: {formatBRL(result.chargesAlreadyIncluded)}. Valor antes dessas despesas: {formatBRL(result.allocationBase)}.</p>}
 </section>;
}
