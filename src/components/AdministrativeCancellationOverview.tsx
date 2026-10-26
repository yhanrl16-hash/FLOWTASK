import {importedProvisionedValue,importedProvisionedText} from '../utils/importedFinancials';
import {normalizeSaleDate} from '../utils/revenueResponsibility';
import {rowField} from '../utils/fieldPresence';
import {formatCpfCnpj} from '../utils/cpfCnpj';
import {RefundAllocation} from './RefundAllocation';
import {FinancialSummary} from './FinancialSummary';
import {legacyProvisionedPayment,resolvePaymentAllocations} from '../utils/paymentAllocations';
import type {PaymentAllocations} from '../utils/paymentAllocations';
import {allowedCostItems} from '../services/formCatalog';
import { IptuPeriodFields, AdditionalRevenueFields } from './AdministrativeChargeFields';
import {AdministrativeInstallmentFields} from './AdministrativeInstallmentFields';
import {QuickSumInput} from './QuickSumInput';
import {validateAdministrativeInstallments} from '../utils/administrativeInstallmentValidation';
import type {AdministrativeInstallment} from '../utils/administrativeInstallmentValidation';
import { optionalIptuPeriod, additionalRevenueTotal } from '../utils/administrativeCharges';
import type { AdditionalRevenue, AnnualRevenue } from '../types';
import { NewBadge } from './NewBadge';
import React, { useState } from 'react';
import {useSessionDraftState,clearSessionDraftScope} from '../hooks/useSessionDraftState';
import { UserRound, Building2, FileText, Coins, ClipboardList, Plus, Trash2, Save, FileDown, Check, Info } from 'lucide-react';
import type { AdministrativeCancellationData, ProcessTask, RefundDeduction } from '../types';
import { calculateRefundBalance, getAdministrativeRefund } from '../utils/refundDeductions';
import { formatBRL } from '../utils/processCalculations';

type Props = {
  task: ProcessTask;
  userId: string;
  onSave: (data: AdministrativeCancellationData, updatedTaskPartial?: Partial<ProcessTask>) => void;
  onExport: (data: AdministrativeCancellationData, updatedTaskPartial?: Partial<ProcessTask>) => void;
};
const inputClass = 'w-full rounded-md border border-slate-200 bg-white px-3 py-1.5 text-sm text-slate-800 outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100';
function MoneyInput({ value, onChange, label, fieldKey, className = '', readOnly = false }: { value: number; onChange: (value: number) => void; label: string; fieldKey?: string; className?: string; readOnly?: boolean }) {
  const [focused, setFocused] = useState(false);
  const [draft, setDraft] = useState('');
  return <QuickSumInput><input data-collab-field={fieldKey} aria-label={label} readOnly={readOnly} type="text" inputMode="decimal" value={focused ? draft : value.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} onFocus={() => { setDraft(String(value).replace('.', ',')); setFocused(true); }} onChange={e => { const text = e.target.value; setDraft(text); const number = Number(text.includes(',') ? text.replace(/\./g, '').replace(',', '.') : text); if (Number.isFinite(number)) onChange(Math.max(0, number)); }} onBlur={() => setFocused(false)} className={className} /></QuickSumInput>;
}
function Detail({ label, value }: { label: string; value?: string }) {
  return <div><dt className="mb-0.5 text-[11px] text-slate-500">{label}</dt><dd className="break-words text-xs font-medium text-slate-800">{value || 'Não informado'}</dd></div>;
}
function Card({ title, icon: Icon, children, className = '', feature }: { title: string; icon: React.ElementType; children: React.ReactNode; className?: string; feature?: string }) {
  return <section className={`rounded-xl border border-slate-200/80 bg-white p-4 shadow-sm ${className}`}><h3 className="mb-3 flex items-center gap-2 text-sm font-bold text-[#15355f]"><Icon className="h-5 w-5 text-blue-700" />{title}{feature && <NewBadge feature={feature} label={title} />}</h3>{children}</section>;
}
export function AdministrativeCancellationOverview({ task, userId, onSave, onExport }: Props) {
  const draftScope=`admin-overview:${task.id}`;
  const initial = task.adminCancellationData;
  const [base, setBase] = useSessionDraftState(userId,draftScope,'base',getAdministrativeRefund(task).base);
  const [deductions, setDeductions] = useSessionDraftState<RefundDeduction[]>(userId,draftScope,'deductions',initial?.refundDeductions || []);
  const [finalDueDate, setFinalDueDate] = useSessionDraftState(userId,draftScope,'finalDueDate',initial?.refundFinalDueDate || '');
  const [paymentAllocations, setPaymentAllocations] = useSessionDraftState<PaymentAllocations>(userId,draftScope,'paymentAllocations',()=>resolvePaymentAllocations(task));
  const [cartorio, setCartorio] = useSessionDraftState(userId,draftScope,'cartorio',initial?.cartorioCostsAmount || 0);
  const [iptu, setIptu] = useSessionDraftState(userId,draftScope,'iptu',initial?.iptuPendingAmount || 0);
  const [waste, setWaste] = useSessionDraftState(userId,draftScope,'waste',initial?.wasteFeeProportionalAmount || 0);
  const [periodTouched, setPeriodTouched] = useSessionDraftState(userId,draftScope,'periodTouched',false);
  const [iptuOriginalPeriodAmount,setIptuOriginalPeriodAmount]=useSessionDraftState<number|undefined>(userId,draftScope,'iptuOriginalPeriodAmount',initial?.iptuOriginalPeriodAmount);
  const [iptuOriginalPeriodAsOf,setIptuOriginalPeriodAsOf]=useSessionDraftState<string>(userId,draftScope,'iptuOriginalPeriodAsOf',initial?.iptuOriginalPeriodAsOf||'');
  const [saleDate,setSaleDate]=useSessionDraftState<string>(userId,draftScope,'saleDate',normalizeSaleDate(initial?.saleDate || task.customFields?.['Data da venda']));
  const [calculationDate, setCalculationDate] = useSessionDraftState(userId,draftScope,'calculationDate',initial?.calculationDate || '');
  const [annualBase, setAnnualBase] = useSessionDraftState(userId,draftScope,'annualBase',initial?.iptuBaseValue || 0);
  const [iptuDivisor,setIptuDivisor]=useSessionDraftState(userId,draftScope,'iptuDivisor',initial?.iptuYearDivisor??360);
  const [adminRate, setAdminRate] = useSessionDraftState(userId,draftScope,'adminRate',initial?.iptuAdminRate ?? 10);
  const [iptuStartDate, setIptuStartDate] = useSessionDraftState<string>(userId,draftScope,'iptuStartDate',initial?.iptuStartDate || '');
  const [iptuRevenueItems, setIptuRevenueItems] = useSessionDraftState<AnnualRevenue[]>(userId,draftScope,'iptuRevenueItems',initial?.iptuRevenueItems || []);
  const [costRevenueItems, setCostRevenueItems] = useSessionDraftState<AdditionalRevenue[]>(userId,draftScope,'costRevenueItems',initial?.costRevenueItems || []);
  const [additionalRevenues, setAdditionalRevenues] = useSessionDraftState<AdditionalRevenue[]>(userId,draftScope,'additionalRevenues',initial?.additionalRevenues || []);
  const [overdueInstallments,setOverdueInstallments]=useSessionDraftState<AdministrativeInstallment[]>(userId,draftScope,'overdueInstallments',initial?.overdueInstallments || []);
  const [notificationInstallments,setNotificationInstallments]=useSessionDraftState<AdministrativeInstallment[]>(userId,draftScope,'notificationInstallments',initial?.notificationInstallments || []);

  const iptuPeriod = optionalIptuPeriod(calculationDate, annualBase, adminRate, iptuStartDate, allowedCostItems(iptuRevenueItems,task.category),iptuDivisor,saleDate);
  const effectiveIptu = calculationDate || periodTouched || iptuRevenueItems.length ? iptuPeriod.totalPendingAmount : iptu;
  const [notes, setNotes] = useSessionDraftState(userId,draftScope,'notes',initial?.administrativeNotes || '');
  const [requestDate, setRequestDate] = useSessionDraftState(userId,draftScope,'requestDate',initial?.requestDate || '');
  const [formalizationDate, setFormalizationDate] = useSessionDraftState(userId,draftScope,'formalizationDate',initial?.formalizationDate || '');
  const [reason, setReason] = useSessionDraftState(userId,draftScope,'reason',initial?.terminationReason || '');
  const [analyst, setAnalyst] = useSessionDraftState(userId,draftScope,'analyst',initial?.analystName ?? task.currentAssignee);
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState('');
  const balance = getAdministrativeRefund({...task,adminCancellationData:{...initial,refundBaseAmount:base,refundDeductions:deductions,additionalRevenues,cartorioCostsAmount:cartorio,iptuPendingAmount:effectiveIptu,wasteFeeProportionalAmount:waste,iptuOriginalPeriodAmount,iptuOriginalPeriodAsOf,saleDate,calculationDate,iptuBaseValue:annualBase,iptuAdminRate:adminRate,iptuYearDivisor:iptuDivisor,iptuStartDate,iptuRevenueItems,costRevenueItems}});
  const field = (name: string) => task.customFields?.[name]?.trim() || '';
  const address = [field('Endereço') || field('Logradouro'), field('Número'), field('Complemento'), field('Bairro'), [field('Cidade'), field('UF')].filter(Boolean).join(' - '), field('CEP') && `CEP ${field('CEP')}`].filter(Boolean).join(', ');
  const update = (id: string, patch: Partial<RefundDeduction>) => { setSaved(false); setDeductions(items => items.map(item => item.id === id ? { ...item, ...patch } : item)); };
  const data = (): AdministrativeCancellationData => ({
    inspectionCost: 0, inspectionPhotoDate: '', inspectionStatus: 'valida', daysSincePhoto: 0,
    hasConstruction: false, hadCartorioNotification: false, iptuCostsAmount: 0,
    ...initial,
    ...(task.category === 'Distrato Bilateral' ? { inspectionCost: 0, inspectionPhotoDate: '', inspectionNotes: '', hasInspectionPhoto: false, daysSincePhoto: 0, conferenceData: initial?.conferenceData ? { ...initial.conferenceData, rules: initial.conferenceData.rules.filter(rule => rule.ruleCategory !== 'vistoria') } : undefined } : {}),
    overdueInstallments,notificationInstallments,
    cartorioCostsAmount: cartorio, iptuPendingAmount: effectiveIptu, wasteFeeProportionalAmount: waste,
    iptuOriginalPeriodAmount,iptuOriginalPeriodAsOf,saleDate,calculationDate, iptuBaseValue: annualBase, iptuAdminRate: adminRate, iptuYearDivisor:iptuDivisor, iptuProportionalMonths: iptuPeriod.proportionalMonths, additionalRevenues, iptuStartDate, iptuRevenueItems: allowedCostItems(iptuRevenueItems,task.category), costRevenueItems: allowedCostItems(costRevenueItems,task.category),
    provisionedRefundAmount: importedProvisionedValue(balance.finalAmount,balance.importedFinancials), refundBaseAmount: base, refundDeductions: deductions, refundFinalDueDate: finalDueDate,
    administrativeNotes: notes, requestDate, formalizationDate, terminationReason: reason, analystName: analyst,
  });
  const action = (exportPdf: boolean) => {
    const invoiceCheck=validateAdministrativeInstallments(overdueInstallments,notificationInstallments,{requireBoth:overdueInstallments.length>0||notificationInstallments.length>0});
    if(!invoiceCheck.valid){setError(invoiceCheck.error);return;}
    if (balance.finalAmount < 0) { setError('IPTU, custas e demais abatimentos excedem o valor a restituir. Ajuste os valores.'); return; }
    try { const update={paymentAllocations,...legacyProvisionedPayment(paymentAllocations)}; if (exportPdf) onExport(data(), update); else { onSave(data(), update); clearSessionDraftScope(userId,draftScope); setSaved(true); } setError(''); }
    catch { setError('Não foi possível concluir a operação. Tente novamente.'); }
  };
  return <div className="flowtask-admin space-y-5">
    <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-4">
      <Card feature="customer-summary-v1" title="Cliente" icon={UserRound}><dl className="grid grid-cols-2 gap-x-3 gap-y-3"><div className="col-span-2"><Detail label="Nome completo" value={task.clientName} /></div><div className="col-span-2"><Detail label="CPF/CNPJ" value={formatCpfCnpj(task.clientDoc)} /></div><Detail label="E-mail" value={field('E-mail')} /><Detail label="Telefone" value={field('Telefone')} /></dl></Card>
      <Card feature="property-address-v1" title="Imóvel / Empreendimento" icon={Building2}><dl className="grid grid-cols-2 gap-3"><div className="col-span-2"><Detail label="Empreendimento" value={task.enterprise || task.loteamento} /></div><Detail label="Quadra" value={task.quadra} /><Detail label="Lote" value={task.lote} /><div className="col-span-2"><Detail label="Endereço" value={address} /></div></dl></Card>
      <Card feature="sale-summary-v1" title="Venda / Contrato" icon={FileText}><dl className="grid grid-cols-2 gap-3"><Detail label="Código da venda" value={field('Venda')} /><label className="text-xs font-semibold text-slate-600">Data da venda<input aria-label="Data da venda do contrato" data-collab-field="admin.saleDate" type="date" value={saleDate} onChange={e=>{setSaved(false);setSaleDate(e.target.value);}} className={inputClass}/></label><Detail label="Valor de tabela" value={field('Valor de tabela')} /><Detail label="Forma de pagamento" value={field('Forma de pagamento')} /><div className="col-span-2"><Detail label="Status da unidade" value={field('Status da unidade')} /></div></dl></Card>
      <Card feature="expense-card-v1" title="Custas e encargos" icon={Coins}><div className="space-y-3">{[{ key:'admin.cartorioCosts', label: 'Custas de cartório', value: cartorio, change: setCartorio }, { key:'admin.iptuAmount', label: 'IPTU proporcional', value: effectiveIptu, change: setIptu }, { key:'admin.wasteAmount', label: 'Taxa de lixo', value: waste, change: setWaste }].map(item => <label key={item.label} className="flex items-center justify-between gap-2 text-xs text-slate-600"><span>{item.label}</span><div className="relative w-28 shrink-0"><span className="absolute left-2 top-2 text-xs">R$</span><MoneyInput fieldKey={item.key} label={item.label} readOnly={item.label === 'IPTU proporcional' && Boolean(calculationDate || periodTouched)} value={item.value} onChange={value => { setSaved(false); item.change(value); }} className={`${inputClass} pl-8 text-right text-xs`} /></div></label>)}</div></Card>
    </div>
    <div className="grid grid-cols-1 items-start gap-4 xl:grid-cols-[1.25fr_1fr]">
      <Card feature="refund-deductions-v1" title="IPTU, custas e Provisionado" icon={Coins}>
        <div className="mb-3 flex flex-wrap items-center justify-between gap-3 rounded-lg bg-blue-50 p-3">
          <label className="text-xs font-semibold text-blue-900">Valor a restituir antes das parcelas<div className="mt-1 flex items-center gap-1 text-xl font-bold"><span>R$</span><MoneyInput fieldKey="admin.refundBaseAmount" label="Valor a restituir antes das parcelas" value={base} onChange={value => { setSaved(false); setBase(value); }} className="w-40 rounded border border-transparent bg-transparent outline-none focus:border-blue-300" /></div></label>
          <p className="flex max-w-56 items-center gap-2 text-[11px] leading-4 text-blue-800"><Info className="h-5 w-5 shrink-0" />IPTU e custas abatem automaticamente. Não repita estes valores em parcelas, ou marque Já incluída no IPTU/custas.</p>
        </div>
        <RefundAllocation source={{...task,adminCancellationData:data()}}/>
        <p className="mb-2 text-xs font-semibold text-slate-500">Outros lançamentos / parcelas já informadas</p>
        <div className="overflow-x-auto rounded-lg border border-slate-200"><table className="w-full min-w-[450px] text-xs"><thead className="bg-slate-50 text-left text-slate-600"><tr><th className="p-2">Parcela</th><th className="p-2">Dt. de vencimento</th><th className="p-2">Valor</th><th className="p-2 text-center">Ações</th></tr></thead><tbody>
          {deductions.map((item, index) => <tr key={item.id} className="border-t border-slate-100"><td className="p-2"><input aria-label={`Parcela ${index + 1}`} value={item.installment} onChange={e => update(item.id, { installment: e.target.value })} className={`${inputClass} w-24 text-xs`} /><label className="mt-1 flex items-center gap-1 text-[10px]"><input data-collab-field={rowField("refund",item.id,"includedInCharges")} type="checkbox" checked={Boolean(item.includedInCharges)} onChange={e=>update(item.id,{includedInCharges:e.target.checked})}/>Já incluída no IPTU/custas</label></td><td className="p-2"><input data-collab-field={rowField("refund",item.id,"dueDate")} aria-label={`Vencimento da parcela ${index + 1}`} type="date" value={item.dueDate} onChange={e => update(item.id, { dueDate: e.target.value })} className={`${inputClass} text-xs`} /></td><td className="p-2"><MoneyInput fieldKey={rowField("refund",item.id,"amount")} label={`Valor da parcela ${index + 1}`} value={item.amount} onChange={value => update(item.id, { amount: value })} className={`${inputClass} w-28 text-xs`} /></td><td className="p-2 text-center"><button type="button" aria-label={`Remover parcela ${index + 1}`} onClick={() => { setSaved(false); setDeductions(items => items.filter(row => row.id !== item.id)); }} className="rounded p-2 text-rose-500 hover:bg-rose-50"><Trash2 className="h-4 w-4" /></button></td></tr>)}
          <tr className="border-t border-slate-100"><td colSpan={4} className="p-2"><button type="button" onClick={() => { setSaved(false); setDeductions(items => [...items, { id: crypto.randomUUID(), installment: `Parcela ${items.length + 1}`, dueDate: '', amount: 0 }]); }} className="inline-flex items-center gap-2 rounded-md border border-blue-300 px-3 py-1.5 font-semibold text-blue-700 hover:bg-blue-50"><Plus className="h-4 w-4" />Adicionar parcela</button></td></tr>
          <tr className="border-t border-slate-100"><td colSpan={4} className="p-2 text-right font-semibold">Total a descontar: <span className="ml-2">{formatBRL(balance.deductionsTotal)}</span></td></tr>
        </tbody><tfoot className="border-t border-emerald-200 bg-emerald-50 font-bold text-emerald-900"><tr><td className="p-2">Provisionado</td><td className="p-2"><input data-collab-field="admin.refundFinalDueDate" aria-label="Vencimento do saldo final" type="date" value={finalDueDate} onChange={e => { setSaved(false); setFinalDueDate(e.target.value); }} className={`${inputClass} bg-emerald-50 text-xs`} /></td><td className="p-2">{importedProvisionedText(balance.finalAmount,balance.importedFinancials,formatBRL)}</td><td className="p-2 text-center">—</td></tr></tfoot></table></div>
        <div className="mt-3 flex items-center gap-4 rounded-lg bg-emerald-100 p-4 text-emerald-950"><span className="rounded-full bg-emerald-700 p-2 text-white"><Check className="h-6 w-6" /></span><div><p className="text-sm font-bold">Provisionado — valor a devolver ao cliente:<NewBadge feature="refund-balance-v1" label="Saldo final de restituição" /></p><output aria-label="Valor final a restituir" className="text-2xl font-extrabold">{importedProvisionedText(balance.finalAmount,balance.importedFinancials,formatBRL)}</output></div></div>
        {balance.finalAmount < 0 && <p role="alert" className="mt-2 text-sm text-rose-700">IPTU, custas e demais abatimentos excedem o valor disponível. Ajuste antes de salvar.</p>}
      </Card>
      <div className="space-y-4">
        <Card feature="admin-notes-v1" title="Observações do cancelamento" icon={FileText}><label className="text-xs text-slate-600">Observações internas<textarea data-collab-field="admin.notes" aria-label="Observações internas" rows={3} maxLength={500} value={notes} onChange={e => { setSaved(false); setNotes(e.target.value); }} className={`${inputClass} mt-1 resize-y`} /></label><p className="mt-1 text-right text-[11px] text-slate-400">{notes.length}/500</p></Card>
        <Card feature="admin-details-v1" title="Dados complementares" icon={ClipboardList}><div className="grid grid-cols-1 gap-3 sm:grid-cols-2"><label className="text-xs text-slate-600">Data da solicitação<input data-collab-field="admin.requestDate" aria-label="Data da solicitação" type="date" value={requestDate} onChange={e => { setSaved(false); setRequestDate(e.target.value); }} className={`${inputClass} mt-1`} /></label><label className="text-xs text-slate-600">Data da formalização<input data-collab-field="admin.formalizationDate" aria-label="Data da formalização" type="date" value={formalizationDate} onChange={e => { setSaved(false); setFormalizationDate(e.target.value); }} className={`${inputClass} mt-1`} /></label><label className="text-xs text-slate-600">Motivo do cancelamento<input data-collab-field="admin.reason" aria-label="Motivo do cancelamento" value={reason} placeholder="Informe o motivo" onChange={e => { setSaved(false); setReason(e.target.value); }} className={`${inputClass} mt-1`} /></label><label className="text-xs text-slate-600">Responsável pela análise<input data-collab-field="admin.analyst" aria-label="Responsável pela análise" value={analyst} onChange={e => { setSaved(false); setAnalyst(e.target.value); }} className={`${inputClass} mt-1`} /></label></div></Card>
        <div className="flex flex-wrap justify-end gap-3"><button type="button" disabled={balance.finalAmount < 0} onClick={() => action(false)} className="inline-flex items-center gap-2 rounded-lg border border-blue-600 bg-white px-4 py-2.5 text-xs font-bold text-blue-700 hover:bg-blue-50 disabled:opacity-50"><Save className="h-4 w-4" />Salvar dados administrativos</button><button type="button" disabled={balance.finalAmount < 0} onClick={() => action(true)} className="inline-flex items-center gap-2 rounded-lg bg-blue-700 px-4 py-2.5 text-xs font-bold text-white hover:bg-blue-800 disabled:opacity-50"><FileDown className="h-4 w-4" />Exportar PDF</button><NewBadge feature="refund-pdf-v1" label="PDF com parcelas e dados administrativos" /></div>
        {saved && <p role="status" className="text-right text-xs text-emerald-700">Dados administrativos salvos.</p>}{error && <p role="alert" className="text-sm text-rose-700">{error}</p>}
      </div>
    </div>
    <AdministrativeInstallmentFields overdue={overdueInstallments} notice={notificationInstallments}
      onOverdue={items=>{setSaved(false);setOverdueInstallments(items);}}
      onNotice={items=>{setSaved(false);setNotificationInstallments(items);}}
    />
    <details className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm"><summary className="cursor-pointer text-sm font-bold text-[#15355f]">Receitas, IPTU e custas detalhadas<NewBadge feature="reference-layout-details-v1" label="Organização do painel"/></summary><div className="mt-4 grid grid-cols-1 gap-4 xl:grid-cols-2"><div className="space-y-4">        <IptuPeriodFields originalPeriodAmount={iptuOriginalPeriodAmount} originalPeriodAsOf={iptuOriginalPeriodAsOf} onOriginalPeriod={(amount,asOf)=>{setSaved(false);setIptuOriginalPeriodAmount(amount);setIptuOriginalPeriodAsOf(asOf);}} saleDate={saleDate} onSaleDate={value=>{setSaved(false);setSaleDate(value);}} divisor={iptuDivisor} onDivisor={v=>{setSaved(false);setPeriodTouched(true);setIptuDivisor(v);}} clientName={task.clientName} enterprise={task.enterprise||task.loteamento} sale={field('Venda')} category={task.category} startDate={iptuStartDate} items={iptuRevenueItems} onStartDate={v => { setSaved(false); setPeriodTouched(true); setIptuStartDate(v); }} onItems={v => { setSaved(false); setPeriodTouched(true); setIptuRevenueItems(v); }} date={calculationDate} annualBase={annualBase} rate={adminRate} onDate={value => { setSaved(false); setPeriodTouched(true); setCalculationDate(value); }} onBase={value => { setSaved(false); setPeriodTouched(true); setAnnualBase(value); }} onRate={value => { setSaved(false); setPeriodTouched(true); setAdminRate(value); }} />
        <AdditionalRevenueFields saleDate={saleDate} title="Notificação via cartório e demais custas (exceto IPTU)" costsOnly category={task.category} base={cartorio} items={costRevenueItems} onChange={items => { setSaved(false); setCostRevenueItems(items); }} />
        <AdditionalRevenueFields saleDate={saleDate} items={additionalRevenues} onChange={items => { setSaved(false); setAdditionalRevenues(items); }} />
        
</div><p className="self-start rounded-lg bg-blue-50 p-4 text-xs leading-relaxed text-blue-900">Confira os lançamentos antes de salvar. O resumo final abaixo discrimina cada receita e mostra o Provisionado, valor que será devolvido ao cliente.</p></div></details>
    <FinancialSummary source={{...task,adminCancellationData:data()}}
      paymentAllocations={paymentAllocations}
      onPaymentAllocationsChange={allocations=>{setSaved(false);setPaymentAllocations(allocations);}}/>
  </div>;
}
