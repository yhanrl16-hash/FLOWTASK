import React from 'react';
import {paymentSourceTab,revenueSourceSection} from '../utils/financialSourceNavigation';
import type {FinancialSourceTab,AdminFinancialSection} from '../utils/financialSourceNavigation';
import {buildFinancialSummary,FinancialSummarySource,FINANCIAL_SUMMARY_RULES} from '../utils/financialSummary';
import {auditRefundOrigin} from '../utils/financialSourceReconciliation';
import {buildRefundInstallmentBreakdown} from '../utils/refundInstallmentsSchedule';
import {confirmedImportedDistratoAllocation} from '../utils/confirmedImportedDistratoAllocation';
import {resolveMaintenanceFinancialAllocation} from '../utils/maintenanceAdminSynchronization';
import {canonicalDistratoAllocation} from '../utils/canonicalDistratoAllocation';
import {formatBRL} from '../utils/processCalculations';
import {NewBadge} from './NewBadge';
import {refundCostAlert} from '../utils/refundCostAlert';
import {administrativeChargeSummary} from '../utils/administrativeCharges';
import {resolvePaymentAllocations, updatePaymentAllocation} from '../utils/paymentAllocations';
import type {PaymentAllocationKey,PaymentAllocationDetails,PaymentAllocations} from '../utils/paymentAllocations';
type Props = {
 source:FinancialSummarySource;
 paymentAllocations?:PaymentAllocations;
 readOnlyPaymentKeys?:readonly PaymentAllocationKey[];
 onPaymentAllocationsChange?:(allocations:PaymentAllocations)=>void;
 /** Redireciona ao único formulário onde o valor foi informado ou calculado. */
 onNavigateToSource?:(tab:FinancialSourceTab,section?:AdminFinancialSection)=>void;
};
type PaymentCellProps = {
 id:PaymentAllocationKey;
 label:string;
 allocations:PaymentAllocations;
 /** Só usar o valor calculado a partir de rubricas reais e registradas. */
 calculatedAmount?:number;
 lockedAmount?:boolean;
 onChange?:(allocations:PaymentAllocations)=>void;
};
function PaymentCells({id,label,allocations,calculatedAmount,lockedAmount=false,onChange}:PaymentCellProps){
 const details:PaymentAllocationDetails=allocations[id]||{paymentDate:'',paymentProcessNumber:''};
 // Priorizar o valor realmente salvo; sem registro, exibir somente a alocação
 // positiva calculada pelos dados financeiros. Não usar números ilustrativos.
 const calculatedKnown=typeof calculatedAmount==='number'&&Number.isFinite(calculatedAmount)&&calculatedAmount>0;
 const displayedAmount=lockedAmount?calculatedAmount:
   details.amount??(calculatedKnown?calculatedAmount:undefined);
 const aligned=(!lockedAmount||typeof details.amount==='number'&&
   Math.round(details.amount*100)===Math.round((calculatedAmount??0)*100));
 const scheduleConfirmed=details.scheduleConfirmed===true&&aligned;
 // Ao registrar/confirmar a programação, persistir a origem real exibida
 // no campo de valor, sem inventar montante nem alterar a restituição.
 const update=(change:Partial<PaymentAllocationDetails>)=>onChange?.(updatePaymentAllocation(
  allocations,id,{...details,amount:displayedAmount,...change,scheduleConfirmed:false},
 ));
 const validDate=Boolean(details.paymentDate&&/^\d{4}-\d{2}-\d{2}$/.test(details.paymentDate)&&!Number.isNaN(Date.parse(details.paymentDate+'T12:00:00')));
 const confirm=()=>{if(!validDate)return;onChange?.(updatePaymentAllocation(
  allocations,id,{...details,amount:displayedAmount,scheduleConfirmed:true},
 ));};
 const dateLabel=`Data de pagamento da ${label}`;
 const processLabel=`Processo de pagamento da ${label}`;
 const inputClass='block w-full min-w-0 rounded-md border border-slate-200 bg-white px-2 py-1.5 text-xs font-normal text-slate-900 focus:border-indigo-500 focus:outline-none';
 return <>
  <td className="w-32 min-w-28 p-1.5">
   {onChange
    ? <input data-collab-field={`paymentAllocations.${id}.amount`} aria-label={`Valor previsto de ${label} em reais`} type="number" min="0" step="0.01" value={displayedAmount??''} placeholder="Não informado" readOnly={lockedAmount} title={lockedAmount?'Valor calculado e vinculado à Tela de Distrato. Altere na origem.':undefined} onChange={e=>update({amount:e.target.value===''?undefined:Number(e.target.value)})} className={inputClass}/>
    : <span data-collab-field={`paymentAllocations.${id}.amount`} className="text-xs">{displayedAmount!==undefined?formatBRL(displayedAmount):'Não informado'}</span>}
  </td>
  <td className="w-36 min-w-32 p-1.5">
   {onChange
    ? <input data-collab-field={`paymentAllocations.${id}.paymentDate`} aria-label={dateLabel} type="date" value={details.paymentDate} onChange={e=>update({paymentDate:e.target.value})} className={inputClass}/>
    : <span data-collab-field={`paymentAllocations.${id}.paymentDate`} aria-label={dateLabel} className="whitespace-nowrap text-xs">{details.paymentDate?details.paymentDate.split('-').reverse().join('/'):''}</span>}
  </td>
  <td className="w-44 min-w-36 p-1.5">
   {onChange
    ? <input data-collab-field={`paymentAllocations.${id}.paymentProcessNumber`} aria-label={processLabel} type="text" maxLength={80} value={details.paymentProcessNumber} placeholder="Nº do processo" onChange={e=>update({paymentProcessNumber:e.target.value})} className={inputClass}/>
    : <span data-collab-field={`paymentAllocations.${id}.paymentProcessNumber`} aria-label={processLabel} className="break-words text-xs">{details.paymentProcessNumber||''}</span>}
  </td>
  <td className="min-w-40 p-1.5">
   {onChange ? <button type="button" disabled={!validDate||scheduleConfirmed} onClick={confirm} aria-label={`Confirmar agendamento de ${label}`} className="w-full rounded-md bg-indigo-600 px-2 py-2 text-xs font-bold text-white disabled:cursor-not-allowed disabled:bg-slate-400">{scheduleConfirmed?'Agendamento confirmado':'Confirmar agendamento'}</button>
   : <span className={scheduleConfirmed?'text-xs font-semibold text-emerald-700':'text-xs text-slate-500'}>{scheduleConfirmed?'Agendado':'Não agendado'}</span>}
  </td>
 </>;
}
export function FinancialSummary({source,paymentAllocations,readOnlyPaymentKeys=[],onPaymentAllocationsChange,onNavigateToSource}:Props){
 const amountLink=(amount:number,label:string,tab:FinancialSourceTab,section?:AdminFinancialSection)=>
  onNavigateToSource
   ? <button type="button" onClick={()=>onNavigateToSource(tab,section)}
       aria-label={'Abrir origem de '+label} title={'Abrir cálculo de '+label}
       className="inline-flex cursor-pointer items-center rounded px-1 font-bold text-inherit no-underline transition-colors hover:bg-indigo-100 hover:text-indigo-950 focus-visible:outline focus-visible:outline-2 focus-visible:outline-indigo-500">
       {formatBRL(amount)}
     </button>
   : formatBRL(amount);
 const paidTab=paymentSourceTab(source.category);
 const baseOrigin:FinancialSourceTab=source.category==='Acordo Jurídico'?'acordo':
  typeof source.adminCancellationData?.refundBaseAmount==='number'?'admin':'distrato';
 const summary=buildFinancialSummary(source);
  const sourceDifference=auditRefundOrigin(source);
 const iptuStatus=administrativeChargeSummary(source.adminCancellationData||{});
 const allocations=resolvePaymentAllocations({...source,paymentAllocations:paymentAllocations??source.paymentAllocations});
 const imported=summary.importedFinancials;
 const canonical=canonicalDistratoAllocation(source);
 const maintenanceLinked=canonical?undefined:resolveMaintenanceFinancialAllocation(source);
 const verifiedImported=canonical||maintenanceLinked?undefined:confirmedImportedDistratoAllocation(source);
 // O CSV pode conter a quantidade real quando o cadastro ADM continua em 0.
 // Nunca supor quantidade a partir do valor da restituição.
 const importedCountText=(source.customFields?.['Nº DE PARCELAS']||'').trim();
 const importedCount=/^[1-9]\d*$/.test(importedCountText)?Number(importedCountText):undefined;
 const registeredCount=source.adminCancellationData?.refundInstallmentsCount;
 const usesImportedCount=!(typeof registeredCount==='number'&&registeredCount>0)&&
  typeof importedCount==='number'&&importedCount>0;
 const installmentBreakdown=buildRefundInstallmentBreakdown({
  provisioned:summary.provisioned,
  count:usesImportedCount?importedCount:registeredCount,
  amountPerInstallment:source.adminCancellationData?.refundInstallmentAmount,
  firstDueDate:source.adminCancellationData?.refundFirstDueDate,
  finalDueDate:source.adminCancellationData?.refundFinalDueDate,
 });
 // Parcelas do provisionado não são descontos adicionais nem agendamentos.
 const installmentTable=(!imported||imported.provisioned!==undefined)&&
  (installmentBreakdown.rows.length>0||installmentBreakdown.warning)
  ?<div className="overflow-x-auto rounded-lg border border-slate-200 p-3">
   <h4 className="mb-2 text-xs font-bold text-slate-900">Parcelamento da restituição — valores calculados</h4>
   {usesImportedCount&&<p className="mb-2 text-xs text-amber-800">Quantidade de parcelas informada na planilha: conferir a programação antes do pagamento.</p>}
   {installmentBreakdown.warning&&<p role="alert" className="mb-2 text-xs font-semibold text-amber-800">{installmentBreakdown.warning}</p>}
   {installmentBreakdown.rows.length>0&&<table aria-label="Todas as parcelas de restituição" className="w-full min-w-[360px] text-xs">
    <thead><tr className="bg-slate-100 text-left"><th className="p-2">Parcela</th><th className="p-2">Vencimento informado</th><th className="p-2 text-right">Valor calculado</th></tr></thead>
    <tbody>{installmentBreakdown.rows.map(row=><tr key={row.number} className="border-b border-slate-100">
     <td className="p-2">{row.number}ª parcela</td>
     <td className="p-2">{row.dueDate?row.dueDate.split('-').reverse().join('/'):'Não informado'}</td>
     <td className="p-2 text-right tabular-nums">{formatBRL(row.amount)}</td>
    </tr>)}</tbody>
    <tfoot><tr className="font-bold"><td colSpan={2} className="p-2">Total da restituição (sem novo desconto)</td><td className="p-2 text-right">{formatBRL(installmentBreakdown.total)}</td></tr></tfoot>
   </table>}
  </div>:null;
 if(imported&&!canonical)return <section aria-label="Valores financeiros informados no CSV" className="space-y-3 rounded-xl border border-blue-200 bg-white p-4">
  {iptuStatus.unverifiedLegacyIptu&&<p role="alert" className="rounded-lg border border-amber-300 bg-amber-50 p-3 text-xs font-semibold text-amber-950">
   IPTU agregado antigo de {formatBRL(iptuStatus.legacyIptuAmount)} sem lançamentos anuais confirmados. Os valores originalmente importados estão preservados, mas precisam de conferência antes do pagamento.
  </p>}
  {verifiedImported&&<div role="note" className="rounded-lg border border-indigo-200 bg-indigo-50 p-3 text-xs text-indigo-950">
   <strong>Fechamento da Tela de Distrato conferido:</strong>
   <p className="mt-1">1ª IPTU: {formatBRL(verifiedImported.iptu)} · 2ª custas: {formatBRL(verifiedImported.costs)} · Saldo final a restituir: <strong>{formatBRL(verifiedImported.provisioned)}</strong>.</p>
   <p className="mt-1">O IPTU histórico agregado do CSV não foi convertido em débito. A composição acima fecha em centavos; os valores originais do CSV são exibidos abaixo e não foram alterados.</p>
   {(verifiedImported.csvCosts!==verifiedImported.costs||verifiedImported.csvProvisioned!==verifiedImported.provisioned)&&<p className="mt-1 font-semibold text-amber-900">Divergência entre CSV e Tela de Distrato: conferir antes de autorizar pagamento.</p>}
  </div>}
  <h3 className="font-bold text-blue-950">Valores informados no CSV</h3>
  <p className="text-xs text-slate-600">Importação sem recálculo. Campos ausentes não representam zero. Ao alterar os campos financeiros, o resumo passa a usar as regras do sistema.</p>
  <table className="w-full text-sm"><tbody>{[['Valor do distrato',imported.distrato],['Total das custas informado',imported.costs],['Provisionado informado (original CSV)',imported.provisioned],['Provisionado calculado (mínimo zero)',imported.provisioned===undefined?undefined:summary.provisioned]].map(([label,value])=><tr key={String(label)} className="border-b"><th className="p-2 text-left">{label}</th><td className="p-2 text-right"> {typeof value==='number'?amountLink(value,String(label),'admin','todos'):label==='Provisionado informado (original CSV)'?(imported.provisionedStatus||'Não informado'):'Não informado'}</td></tr>)}</tbody></table>
  {(onPaymentAllocationsChange||Object.values(allocations).some(record=>record.paymentDate||record.paymentProcessNumber))&&<div className="overflow-x-auto"><table aria-label="Referências de pagamento dos valores importados" className="w-full min-w-[520px] text-xs"><thead><tr className="bg-slate-100 text-left"><th className="p-2">Pagamento</th><th className="p-2">Valor (R$)</th><th className="p-2">Data prevista</th><th className="p-2">Processo de pagamento</th><th className="p-2">Agendamento</th></tr></thead><tbody>{[{id:'iptu' as const,label:'1ª parcela — IPTU',charge:summary.allocationRows[0]?.amount||0},{id:'costs' as const,label:'2ª parcela — Custas',charge:summary.allocationRows[1]?.amount||0},{id:'provisioned' as const,label:'Provisionado',charge:summary.provisioned}].filter(entry=>
  entry.id==='provisioned'||installmentBreakdown.rows.length>0||entry.charge>0||
  typeof allocations[entry.id]?.amount==='number'||Boolean(allocations[entry.id]?.paymentDate||allocations[entry.id]?.paymentProcessNumber)
 ).map(entry=><tr key={entry.id} className="border-b"><td className="p-2">{entry.label}</td><PaymentCells id={entry.id} label={entry.label} allocations={allocations} calculatedAmount={entry.id==='provisioned'&&imported.provisioned!==undefined?summary.provisioned:undefined} onChange={readOnlyPaymentKeys.includes(entry.id)?undefined:onPaymentAllocationsChange}/></tr>)}</tbody></table></div>}

  {installmentTable}
 </section>;
 const costAlert=refundCostAlert(summary);
 const visibleRevenueGroups=summary.revenueGroups.filter(g=>Math.round(g.amount*100)!==0);
 return <section className="space-y-4 rounded-xl border border-blue-200 bg-white p-4 shadow-sm" aria-label="Resumo final de receitas e provisionado">
 {canonical&&<div role="status" className="rounded-lg border border-indigo-300 bg-indigo-50 p-3 text-xs text-indigo-950">
  <strong>Parcelas sincronizadas com a Tela de Distrato:</strong>
  <p className="mt-1">1ª IPTU {formatBRL(canonical.iptu)} · 2ª custas {formatBRL(canonical.costs)} · 3ª cliente {formatBRL(canonical.provisioned)} · Base {formatBRL(canonical.base)}.</p>
  <p className="mt-1">As parcelas são componentes da base após retenção e não devem ser descontadas novamente. Valores planejados são atualizados ao salvar o Distrato; as datas e referências de pagamento continuam editáveis.</p>
 </div>}
 {imported&&canonical&&<div role="alert" className="rounded-lg border border-amber-300 bg-amber-50 p-3 text-xs text-amber-950">
  <strong>Valores históricos do CSV preservados para conferência.</strong>
  <p className="mt-1">Custas originais: {typeof imported.costs==='number'?formatBRL(imported.costs):'não informadas'} · Provisionado original: {typeof imported.provisioned==='number'?formatBRL(imported.provisioned):'não informado'}. A composição vigente é a da Tela de Distrato validada; não modificamos os itens originais nem o IPTU histórico não confirmado.</p>
 </div>}
 <h3 className="text-base font-bold text-blue-950">Resumo final de receitas e restituição<NewBadge feature="revenue-provisioned-summary-v1" label="Resumo por receita e provisionado"/></h3>
  {sourceDifference&&<div role="alert" className="rounded-lg border-2 border-amber-400 bg-amber-50 p-3 text-sm text-amber-950">
    <p className="font-bold">Divergência entre Tela de Distrato e cálculo financeiro. Conferir antes de autorizar pagamento.</p>
    <p className="mt-1">Provisionado informado no distrato: <strong>{formatBRL(sourceDifference.sourceProvisioned)}</strong>.
      Cálculo administrativo atual: <strong>{formatBRL(sourceDifference.calculatedProvisioned)}</strong>.
      Diferença: <strong>{formatBRL(Math.abs(sourceDifference.difference))}</strong>.</p>
    {sourceDifference.missingOriginalIptu&&<p className="mt-1 font-semibold">
      IPTU registrado no distrato: {formatBRL(sourceDifference.originalIptu)}, porém a 1ª parcela do cálculo atual não contém IPTU.
      O valor original não foi apagado nem abatido automaticamente.
    </p>}
  </div>}
 {iptuStatus.unverifiedLegacyIptu&&<div role="alert" className="rounded-lg border border-amber-300 bg-amber-50 p-3 text-xs text-amber-950">
  IPTU histórico de {formatBRL(iptuStatus.legacyIptuAmount)} ainda sem discriminação e não confirmado. Não está incluído nos encargos calculados; confira em Cancelamento ADM.
 </div>}
 {costAlert.show&&<div role="alert" aria-live="polite" className="rounded-lg border-2 border-amber-400 bg-amber-50 p-3 text-sm text-amber-950">
  <strong>Atenção: valor total a restituir inferior às custas lançadas.</strong>
  <p className="mt-1">Restituição antes dos abatimentos: {formatBRL(costAlert.refund)}. Custas lançadas: {formatBRL(costAlert.costs)}. Diferença: {formatBRL(costAlert.difference)}.</p>
  <p className="mt-1 text-xs">Confira os lançamentos antes de salvar. Este aviso não modifica os cálculos e não bloqueia o cadastro.</p>
 </div>}
 <div className="overflow-x-auto"><table className="w-full text-xs"><thead className="bg-slate-100 text-left"><tr><th className="p-2">Composição do valor pago</th><th className="p-2 text-right">Valor</th></tr></thead><tbody>{summary.payments.filter(p=>Math.round(p.amount*100)!==0).map(p=><tr key={p.label} className="border-b border-slate-100"><td className="p-2">{p.label}</td><td className="p-2 text-right tabular-nums">{amountLink(p.amount,p.label,paidTab)}</td></tr>)}<tr className="bg-blue-50 font-bold"><td className="p-2">Total pago</td><td className="p-2 text-right">{amountLink(summary.totalPaid,'Total pago',paidTab)}</td></tr>{(summary.retentionPercentage!==0||summary.retained!==0)&&<tr><td className="p-2">{summary.bilateralRetention?'Retenção contratual ('+summary.retentionPercentage+'% do contrato)':'Retenção ('+summary.retentionPercentage+'%)'}</td><td className="p-2 text-right">{amountLink(summary.contractualRetained,'Retenção',paidTab)}</td></tr>}{summary.bilateralRetention&&<><tr><td className="p-2">Valor do contrato (base da retenção)</td><td className="p-2 text-right">{amountLink(summary.retentionBase,'Valor do contrato',paidTab)}</td></tr><tr><td className="p-2">Retenção de fruição</td><td className="p-2 text-right">{amountLink(summary.fruition,'Retenção de fruição',paidTab)}</td></tr><tr className="font-bold"><td className="p-2">Total das retenções</td><td className="p-2 text-right">{amountLink(summary.retained,'Total das retenções',paidTab)}</td></tr></>}{(source.distratoData?.retentionEntries||[]).length>0&&<tr><td colSpan={2} className="p-2"><div className="rounded border border-indigo-100 bg-indigo-50 p-2 text-xs text-indigo-950"><strong>Composição das retenções</strong><ul className="mt-1 space-y-1"><li>Retenção contratual: {source.distratoData?.retentionPercentage??0}%</li>{source.distratoData?.retentionEntries?.map(entry=><li key={entry.id}>{entry.label||'Retenção adicional'}: {entry.mode==='fixed'?formatBRL(entry.fixedAmount??0):entry.percentage+'%'}</li>)}</ul><p className="mt-1 font-semibold">Os percentuais incidem sobre {summary.bilateralRetention?'o valor do contrato':'o mesmo valor pago'}, sem descontos sucessivos.</p></div></td></tr>}<tr className="font-bold"><td className="p-2">Base do distrato antes dos abatimentos</td><td className="p-2 text-right">{amountLink(summary.base,'Base do distrato antes dos abatimentos',baseOrigin,baseOrigin==='admin'?'comentario':undefined)}</td></tr></tbody></table></div>
 {visibleRevenueGroups.length>0&&<div className="overflow-x-auto"><table className="w-full min-w-[420px] text-xs"><thead className="bg-slate-100 text-left"><tr><th className="p-2">Receita / custa</th><th className="p-2">Período / tratamento</th><th className="p-2 text-right">Valor</th></tr></thead><tbody>{visibleRevenueGroups.map(g=><React.Fragment key={g.key}>{g.items.filter(item=>Math.round(item.amount*100)!==0).map((item,i)=><tr key={i} className="border-b border-slate-100"><td className="p-2">{item.label}</td><td className="p-2">{item.period}<span className="block text-slate-500">{item.deduct?'Abate a restituição (descontos detalhados abaixo)':'Somente registro'}</span></td><td className="p-2 text-right">{amountLink(item.amount,item.label,'admin',revenueSourceSection(g.key))}</td></tr>)}{g.items.filter(item=>Math.round(item.amount*100)!==0).length>1&&<tr className="bg-blue-50 font-semibold"><td className="p-2" colSpan={2}>Subtotal: {g.label}</td><td className="p-2 text-right">{amountLink(g.amount,'Subtotal de '+g.label,'admin',revenueSourceSection(g.key))}</td></tr>}</React.Fragment>)}{!visibleRevenueGroups.length&&<tr><td colSpan={3} className="p-2 text-slate-500">Nenhuma receita adicional registrada.</td></tr>}<tr className="bg-slate-100 font-bold"><td colSpan={2} className="p-2">Total de receitas e custas registradas</td><td className="p-2 text-right">{amountLink(summary.recordedTotal,'Total de receitas e custas registradas','admin','todos')}</td></tr></tbody></table></div>}
 <div className="overflow-x-auto">
  <table className="w-full min-w-[690px] text-xs">
   <thead className="bg-slate-100 text-left">
    <tr>
     <th className="p-2">Abatimentos efetivos</th>
     <th className="p-2">Valor (R$)</th>
     <th className="p-2">Data prevista</th>
     <th className="p-2">Processo de pagamento</th>
     <th className="p-2">Agendamento</th>
     <th className="p-2 text-right">Abatimento calculado</th>
    </tr>
   </thead>
   <tbody>
    {summary.allocationRows.slice(0,2).filter(item=>{
  const id=item.number===1?'iptu':'costs';
  const containsCharges=summary.allocationRows.slice(0,2).some(row=>row.amount>0);
  return item.amount>0||containsCharges||installmentBreakdown.rows.length>0||
   typeof allocations[id]?.amount==='number'||Boolean(allocations[id]?.paymentDate||allocations[id]?.paymentProcessNumber);
 }).map(item=>{
     const id:PaymentAllocationKey=item.number===1?'iptu':'costs';
     const label=item.number===1?'1ª parcela — IPTU':'2ª parcela — Custas';
     return <tr key={item.number} className="border-b border-slate-100">
      <td className="p-2 font-semibold">{item.number}ª parcela — {item.label}</td>
      <PaymentCells id={id} label={label} allocations={allocations} calculatedAmount={item.amount} lockedAmount={Boolean(canonical)} onChange={readOnlyPaymentKeys.includes(id)?undefined:onPaymentAllocationsChange}/>
      <td className="p-2 text-right whitespace-nowrap tabular-nums">{formatBRL(item.amount)}</td>
     </tr>;
    })}
    {summary.chargesAlreadyIncluded>0&&<tr>
     <td colSpan={5} className="p-2">Já abatido na base — não descontar novamente</td>
     <td className="p-2 text-right whitespace-nowrap">− {amountLink(summary.chargesAlreadyIncluded,'Custas já incluídas','admin','iptu_calculos')}</td>
    </tr>}
    {summary.installments.map((p,i)=><tr key={p.id||i} className="border-b border-slate-100">
     <td className="p-2">{p.installment||`Parcela ${i+1}`}{p.includedInCharges&&<span className="block text-[10px]">Já incluída no IPTU/custas — não abate novamente</span>}</td>
     <td colSpan={4} className="p-2">{p.dueDate?'Vencimento: '+p.dueDate.split('-').reverse().join('/'):''}</td>
     <td className="p-2 text-right whitespace-nowrap">{formatBRL(p.amount)}</td>
    </tr>)}
    {Math.round(summary.discountedRevenueTotal*100)!==0&&<tr>
     <td colSpan={5} className="p-2">Outras receitas marcadas para desconto</td>
     <td className="p-2 text-right whitespace-nowrap">{amountLink(summary.discountedRevenueTotal,'Outras receitas descontadas','admin','comentario')}</td>
    </tr>}
    <tr className="font-bold">
     <td colSpan={5} className="p-2">Total a descontar</td>
     <td className="p-2 text-right whitespace-nowrap">{amountLink(summary.deductionsTotal,'Total a descontar','admin','todos')}</td>
    </tr>
   </tbody>
   <tfoot className="bg-emerald-100 text-emerald-950">
    <tr>
     <td className="p-2 font-bold">Última parcela — PROVISIONADO do cliente
      {summary.finalDueDate&&<span className="mt-1 block text-[11px] font-normal">Vencimento: {summary.finalDueDate.split('-').reverse().join('/')}</span>}
     </td>
     <PaymentCells id="provisioned" label="última parcela — Provisionado" allocations={allocations} calculatedAmount={summary.provisioned} lockedAmount={Boolean(canonical)} onChange={readOnlyPaymentKeys.includes('provisioned')?undefined:onPaymentAllocationsChange}/>
     <td className="p-2 text-right whitespace-nowrap text-xl font-extrabold">
      <output aria-label="Provisionado final">{amountLink(summary.provisioned,'Provisionado final','admin','comentario')}</output>
     </td>
    </tr>
   </tfoot>
  </table>
 </div>
 {installmentTable}
 {onPaymentAllocationsChange&&readOnlyPaymentKeys.length>0&&<p className="text-xs font-semibold">Pagamentos liquidados ou divididos em múltiplos vínculos/parcelas: referências e datas são exibidas aqui; edite os registros individuais na aba Pagamento para preservar valores e comprovantes.</p>}
 {onPaymentAllocationsChange&&<p className="text-[11px] text-slate-600">Preencha a data, clique em Confirmar agendamento na parcela e depois salve o processo no botão principal. Alterações posteriores exigem nova confirmação. Agendar não confirma quitação nem altera o cálculo financeiro.</p>}
 {summary.accountingBalance<0&&<p role="status" className="text-xs text-slate-600">Provisionado limitado a R$ 0,00 porque os abatimentos superam a base disponível. A diferença permanece separada para conferência contábil.</p>}
 <p className="text-xs text-slate-600">{FINANCIAL_SUMMARY_RULES.find(r=>r.id==='provisioned')?.formula} Consulte a memória completa em Regras e Cálculos.</p>
 </section>;
}
