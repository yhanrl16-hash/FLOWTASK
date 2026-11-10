import {SearchableSelect} from './SearchableSelect';

import {isOutsideClientResponsibility,revenueYear} from '../utils/revenueResponsibility';
import {rowField} from '../utils/fieldPresence';
import {IptuRevenueMatrix} from './IptuRevenueMatrix';
import {classifyMunicipalRevenue} from '../utils/iptuRevenueMatrix';
import {QuickSumInput} from './QuickSumInput';
import {allowedCostTypes,allowedCostItems} from '../services/formCatalog';
import {useFormCatalog} from './ConfiguredProcessFields';
import type {ProcessCategory} from '../types';
import React from 'react';
import type { AdditionalRevenue, AnnualRevenue } from '../types';
import { optionalIptuPeriod, calculationDateFromDays, additionalRevenueTotal } from '../utils/administrativeCharges';
import { formatBRL } from '../utils/processCalculations';
import { NewBadge } from './NewBadge';
const input = 'mt-1 w-full rounded-md border border-slate-300 bg-white p-2 text-xs text-slate-800';
type IptuProps = { originalPeriodAmount?:number; originalPeriodAsOf?:string; onOriginalPeriod?:(amount:number|undefined,asOf:string)=>void; saleDate?:string; onSaleDate?:(value:string)=>void; divisor?:number; onDivisor?:(value:number)=>void; clientName?:string; enterprise?:string; sale?:string; category?: ProcessCategory; date: string; startDate?: string; items?: AnnualRevenue[]; annualBase: number; rate: number; onDate: (v: string) => void; onStartDate?: (v: string) => void; onItems?: (v: AnnualRevenue[]) => void; onBase: (v: number) => void; onRate: (v: number) => void; disabled?: boolean };
export function IptuPeriodFields({ saleDate='',onSaleDate, divisor=360,onDivisor, clientName,enterprise,sale, category, date, startDate = '', items = [], annualBase, rate, onDate, onStartDate, onItems, onBase, onRate, disabled = false }: IptuProps) {
  const catalog=useFormCatalog();
  const options=allowedCostTypes('iptu',category,catalog);
  const [selectedType,setSelectedType]=React.useState('iptu');
  const newType=options.find(t=>t.id===selectedType)||options[0];
  const visibleAnnualItems=category?allowedCostItems(items,category):items;
  const result = optionalIptuPeriod(date, annualBase, rate, startDate, visibleAnnualItems,divisor,saleDate);
  const [daysDraft,setDaysDraft]=React.useState(date?String(result.daysElapsed):'');
  const [daysError,setDaysError]=React.useState('');
  React.useEffect(()=>{setDaysDraft(date&&!result.error?String(result.daysElapsed):'');setDaysError('');},[date,result.daysElapsed,result.error]);
  const changeDays=(value:string)=>{
    setDaysDraft(value);
    if(!value.trim()){
      setDaysError('');
      onDate('');
      return;
    }
    try{
      const calculationYear=Number.isInteger(result.year)?result.year:new Date().getFullYear();
      const nextDate=calculationDateFromDays(calculationYear,Number(value));
      setDaysError('');
      onDate(nextDate);
    }catch(e){
      setDaysError(e instanceof Error?e.message:'Quantidade de dias inválida.');
    }
  };
  const currentAmount=items.length?result.itemResults.filter(item=>item.year===result.year).reduce((sum,item)=>sum+Math.round(item.calculatedAmount*100),0)/100:result.proportionalAmount;
  const annualCurrentYear=result.itemResults.filter(item=>item.year===result.year&&['iptu','lixo'].includes(classifyMunicipalRevenue(item) ?? '')&&!item.outsideClientResponsibility);
  const annualIptuAndWaste=annualCurrentYear.reduce((sum,item)=>sum+Math.round(item.amount*100),0)/100;
  const proportionalIptuAndWaste=annualCurrentYear.reduce((sum,item)=>sum+Math.round(item.calculatedAmount*100),0)/100;
  const update = (id: string, patch: Partial<AnnualRevenue>) => onItems?.(items.map(item => item.id === id ? { ...item, ...patch } : item));
  return <section className="iptu-calculation-sheet space-y-3 rounded-xl border border-slate-300 bg-slate-100 p-3 sm:p-5">
    <label className="block text-xs font-bold text-blue-950">Data da venda<input data-collab-field="admin.saleDate" aria-label="Data da venda" type="date" value={saleDate} disabled={disabled||!onSaleDate} onChange={e=>onSaleDate?.(e.target.value)} className={input}/></label>
    <p className="text-xs text-blue-900">{saleDate?`Exercícios até ${saleDate.slice(0,4)} (inclusive) não são responsabilidade do cliente e não abatem a restituição.`:'Informe a data da venda para aplicar a regra de responsabilidade por exercício.'}</p>
    <h4 className="border-y-2 border-slate-800 bg-white px-3 py-2 text-center text-xl font-extrabold text-slate-950">Cálculo de IPTU/ITU<NewBadge feature="iptu-sheet-layout-v1" label="Ficha de cálculo de IPTU"/></h4>
    {(clientName||enterprise||sale)&&<dl className="grid grid-cols-1 gap-2 text-xs sm:grid-cols-2"><div className="flex gap-2 border border-slate-300 bg-white p-2"><dt className="font-bold">Cliente:</dt><dd>{clientName||'Não informado'}</dd></div><div className="flex gap-2 border border-slate-300 bg-white p-2"><dt className="font-bold">Emp(OBRA)/Venda:</dt><dd>{[enterprise,sale].filter(Boolean).join(' / ')||'Não informado'}</dd></div></dl>}
    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
      <label className="text-xs text-slate-600">Data inicial do ano<input aria-label="Data inicial do IPTU" type="date" value={result.effectiveStart} readOnly className={input} /></label>
      <label className="text-xs text-slate-600">Data de cálculo<input data-collab-field="admin.calculationDate" aria-label="Data do processo para IPTU" type="date" value={date} disabled={disabled} onChange={e => onDate(e.target.value)} className={input} /></label>
      <label className="text-xs text-slate-600">Quantidade de dias (inclui o primeiro)<NewBadge feature="editable-calculation-days-v1" label="Dias e data de cálculo sincronizados"/><input data-collab-field="admin.calculationDays" aria-label="Quantidade de dias do cálculo IPTU" type="number" min="1" max={result.totalDaysInYear} step="1" value={daysDraft} disabled={disabled} onChange={e=>changeDays(e.target.value)} aria-invalid={Boolean(daysError)} className={input}/><span className="mt-1 block text-[11px]">Data = 01/01/{result.year} + (dias − 1). Limite: {result.totalDaysInYear} dias.</span></label>
      {!items.length && <label className="text-xs text-slate-600">Valor base anual (R$)<QuickSumInput><input data-collab-field="admin.iptuAnnualBase" aria-label="Valor base anual do IPTU" type="number" min="0" step="0.01" value={annualBase} disabled={disabled} onChange={e => onBase(Math.max(0, Number(e.target.value) || 0))} className={input} /></QuickSumInput></label>}
      <label className="text-xs text-slate-600">Divisor do proporcional (dias)<NewBadge feature="editable-iptu-divisor-v1" label="Divisor configurável por processo"/><input data-collab-field="admin.iptuDivisor" aria-label="Divisor do proporcional IPTU" type="number" min="0.01" step="any" value={divisor} disabled={disabled||!onDivisor} onChange={e=>{const value=Number(e.target.value);if(Number.isFinite(value)&&value>0)onDivisor?.(value);}} className={input}/><span className="mt-1 block text-[11px]">Padrão: 360 dias (comercial); 365 ou 366 também são permitidos. Não altera a contagem de dias entre as datas.</span>{onDivisor&&<button type="button" disabled={disabled} onClick={()=>onDivisor(360)} className="mt-1 text-xs font-semibold text-blue-700 underline">Usar ano comercial: 360 dias</button>}</label>
      <label className="text-xs text-slate-600">Taxa administrativa (%)<input data-collab-field="admin.iptuAdminRate" aria-label="Taxa administrativa do IPTU" type="number" min="0" step="0.01" value={rate} disabled={disabled} onChange={e => onRate(Math.max(0, Number(e.target.value) || 0))} className={input} /></label>
    </div>
    <p className="text-xs font-semibold">Diferença entre as datas + 1 (divisor {divisor} dias): <output aria-label="Dias inclusivos do IPTU">{result.daysElapsed} dias</output></p>
    {daysError && <p role="alert" className="text-xs text-rose-700">{daysError} A data anterior foi mantida.</p>}
    {result.error && <p role="alert" className="text-xs text-rose-700">{result.error}</p>}
    <p className="text-xs text-slate-600">Na tabela, o exercício vigente permite aplicar o proporcional. Nos detalhes avançados, marque “Usar data de cálculo” para calcular proporcionalmente. As demais entram integralmente, mesmo sem data de cálculo. O proporcional usa os dias corridos inclusivos divididos pelo divisor informado ({divisor} dias). A taxa administrativa incide sobre a soma dos lançamentos da ficha. Valores não preenchidos não são lançados. Campos opcionais.</p>
    {annualCurrentYear.length>0&&<div className="grid gap-2 rounded-lg border border-blue-300 bg-slate-900/80 p-3 text-xs text-slate-100 sm:grid-cols-3" aria-label="Conferência da base anual da planilha">
      <div><span className="block text-slate-300">IPTU + lixo anual ({result.year})</span><strong className="text-sm">{formatBRL(annualIptuAndWaste)}</strong></div>
      <div><span className="block text-slate-300">Dias proporcionais</span><strong className="text-sm">{result.daysElapsed}/{result.calculationYearDays}</strong></div>
      <div><span className="block text-slate-300">IPTU + lixo proporcional</span><strong className="text-sm">{formatBRL(proportionalIptuAndWaste)}</strong></div>
    </div>}
    <IptuRevenueMatrix saleDate={saleDate} items={visibleAnnualItems} currentYear={result.year} annualBase={annualBase} onChange={onItems} disabled={disabled}/>
    <details className="rounded-lg border border-slate-300 bg-white p-3"><summary className="cursor-pointer text-xs font-bold text-blue-800">Detalhes avançados dos lançamentos ({items.length})</summary><div className="mt-3 space-y-3">
    {result.itemResults.map((item, i) => <div key={item.id} className="grid grid-cols-1 gap-2 rounded-lg border bg-white p-3 sm:grid-cols-2">
      <label className="text-xs">Tipo de receita / custa<SearchableSelect data-collab-field={rowField('iptu',item.id,'costTypeId')} aria-label={`Tipo IPTU ${i+1}`} value={item.costTypeId || ''} disabled={disabled} onChange={e=>{const type=options.find(t=>t.id===e.target.value);if(type)update(item.id,{costTypeId:type.id,description:type.label,calculationMode:type.calculationMode,useCalculationDate:type.calculationMode==='integral'?false:item.useCalculationDate});}} className={input}><option value="">Receita informada manualmente</option>{item.costTypeId&&!options.some(t=>t.id===item.costTypeId)&&<option value={item.costTypeId}>{item.description} (salvo)</option>}{options.map(type=><option key={type.id} value={type.id}>{type.label}</option>)}</SearchableSelect></label>
      <label className="text-xs">Receita<input data-collab-field={rowField('iptu',item.id,'description')} aria-label={`Receita IPTU ${i + 1}`} value={item.description} disabled={disabled} onChange={e => update(item.id, {description: e.target.value})} className={input} /></label>
      <label className="text-xs">Ano / exercício<input data-collab-field={rowField('iptu',item.id,'year')} aria-label={`Ano IPTU ${i + 1}`} type="number" min="1900" max="9999" step="1" value={item.year ?? ''} disabled={disabled || !onItems} onChange={e=>{const value=e.target.value;if(value===''){update(item.id,{year:undefined});return;}const year=Number(value);if(Number.isInteger(year)&&year>=0&&year<=9999)update(item.id,{year});}} className={input} /></label>
      <label className="text-xs">{item.useCalculationDate && item.calculationMode!=='integral'?'Valor anual (R$)':'Valor integral (R$)'}<QuickSumInput><input data-collab-field={rowField('iptu',item.id,'amount')} aria-label={`Valor IPTU ${i + 1}`} type="number" min="0" step="0.01" value={item.amount} disabled={disabled} onChange={e => update(item.id, {amount: Math.max(0, Number(e.target.value) || 0)})} className={input} /></QuickSumInput></label>
      <label className="flex items-center gap-2 text-xs"><input data-collab-field={rowField('iptu',item.id,'useCalculationDate')} type="checkbox" aria-label={`Usar data de cálculo IPTU ${i+1}`} checked={item.useCalculationDate===true} disabled={disabled || item.calculationMode==='integral'} onChange={e=>update(item.id,{useCalculationDate:e.target.checked})}/>Usar data de cálculo (proporcional)<NewBadge feature="iptu-explicit-proportional-v1" label="Proporcional somente na receita marcada"/></label>
      <p className="text-xs font-semibold">{item.outsideClientResponsibility ? 'Não é responsabilidade do cliente (ano menor ou igual ao da venda)' : item.future ? 'Exercício posterior ao cálculo: não somado' : item.isProportional ? 'Proporcional' : 'Integral'}: {formatBRL(item.calculatedAmount)}</p>
      <button type="button" disabled={disabled} onClick={() => onItems?.(items.filter(row => row.id !== item.id))} className="text-xs text-rose-700">Remover receita IPTU {i + 1}</button>
    </div>)}
    <label className="block text-xs">Tipo para adicionar<NewBadge feature="cost-type-menu-v1" label="Menu de tipos de custas"/><SearchableSelect aria-label="Tipo de receita IPTU para adicionar" value={newType?.id || ''} disabled={disabled} onChange={e=>setSelectedType(e.target.value)} className={input}>{options.map(type=><option key={type.id} value={type.id}>{type.label}</option>)}</SearchableSelect></label>
    <button type="button" disabled={disabled || !newType} onClick={() => newType && onItems?.([...items, {id: crypto.randomUUID(), costTypeId:newType.id,calculationMode:newType.calculationMode,useCalculationDate:false,description: newType.label, period: '', year: result.year, amount: items.length || newType.calculationMode==='integral' ? 0 : annualBase}])} className="rounded border border-emerald-400 bg-white px-3 py-2 text-xs font-bold text-emerald-800">Adicionar receita de IPTU / demais receitas</button>
    </div></details>
    <table className="w-full border-collapse text-xs"><tbody>{[
      ['Valor devido pelo cliente sem a taxa administrativa',result.proportionalAmount],
      [`Valor competente ao ano do distrato (${result.year})`,currentAmount],
      [`Taxa administrativa (${rate}%)`,result.adminFeeAmount],
      ['Valor devido pelo cliente com a taxa administrativa',result.totalPendingAmount],
    ].map(([label,value],i)=><tr key={String(label)} className={i===3?'border-y-2 border-slate-800 bg-white font-bold text-slate-950':'border-b border-slate-300 bg-white/70 text-slate-700'}><th className="p-2 text-left font-medium">{label}</th><td className="p-2 text-right font-semibold tabular-nums">{formatBRL(Number(value))}</td></tr>)}</tbody></table>
    
    {/* O quadro informativo do IPTU atualizado foi retirado a pedido.
        O divisor continua editável acima e as referências históricas já salvas
        permanecem no processo, sem impactar o cálculo financeiro. */}
  </section>;
}
export function AdditionalRevenueFields({ saleDate='', items, onChange, disabled = false, title = 'Outras receitas', costsOnly = false, base = 0, category }: { saleDate?:string; items: AdditionalRevenue[]; onChange: (items: AdditionalRevenue[]) => void; disabled?: boolean; title?: string; costsOnly?: boolean; base?: number; category?: ProcessCategory }) {
  const catalog=useFormCatalog();const options=allowedCostTypes('custas',category,catalog);const [selectedType,setSelectedType]=React.useState('');const newType=options.find(t=>t.id===selectedType)||options[0];
  const visibleItems=category?allowedCostItems(items,category):items;
  const update = (id: string, patch: Partial<AdditionalRevenue>) => onChange(items.map(item => item.id === id ? { ...item, ...patch } : item));
  return <section className="space-y-3 rounded-lg border border-blue-200 bg-blue-50/30 p-3"><h4 className="text-sm font-bold text-blue-900">{title}<NewBadge feature={costsOnly ? "cost-revenues-v2" : "additional-revenues-v1"} label="Outras receitas com período e valor" /></h4><p className="text-xs text-slate-600">{costsOnly ? 'Custas de cartório, notificações e demais custas. Lance IPTU somente no quadro de IPTU. Campos opcionais; custas são descontadas automaticamente da restituição.' : 'Campos opcionais. Marque apenas as receitas que devem ser descontadas da restituição.'}</p>{visibleItems.map((item, index) => <div key={item.id} className="grid grid-cols-1 gap-2 rounded-lg border border-slate-200 bg-white p-3 sm:grid-cols-3">{costsOnly&&<label className="text-xs text-slate-600">Tipo de custa<SearchableSelect data-collab-field={rowField(costsOnly?'costs':'revenues',item.id,'costTypeId')} aria-label={`Tipo de custa ${index+1}`} value={item.costTypeId||''} disabled={disabled} onChange={e=>{const type=options.find(t=>t.id===e.target.value);if(type)update(item.id,{costTypeId:type.id,description:type.label});}} className={input}><option value="">Custa informada manualmente</option>{item.costTypeId&&!options.some(t=>t.id===item.costTypeId)&&<option value={item.costTypeId}>{item.description} (salvo)</option>}{options.map(type=><option key={type.id} value={type.id}>{type.label}</option>)}</SearchableSelect></label>}<label className="text-xs text-slate-600">Receita / descrição<input data-collab-field={rowField(costsOnly?'costs':'revenues',item.id,'description')} aria-label={`Descrição da receita ${index + 1}`} value={item.description} disabled={disabled} onChange={e => update(item.id, { description: e.target.value })} className={input} /></label><label className="text-xs text-slate-600">Ano / exercício<input aria-label={`Ano da receita ${index+1}`} type="number" min="1900" max="9999" step="1" value={item.year??''} disabled={disabled} onChange={e=>update(item.id,{year:e.target.value?Number(e.target.value):undefined})} className={input}/></label>{isOutsideClientResponsibility(item,saleDate)&&<p className="text-xs font-bold text-amber-800">Não é responsabilidade do cliente — não descontada.</p>}{saleDate&&revenueYear(item)===undefined&&<p className="text-xs text-amber-800">Informe o exercício para conferir a responsabilidade. Sem ano identificável, não há exclusão automática.</p>}<label className="text-xs text-slate-600">Período<input data-collab-field={rowField(costsOnly?'costs':'revenues',item.id,'period')} aria-label={`Período da receita ${index + 1}`} placeholder="Ex.: janeiro a março/2026" value={item.period} disabled={disabled} onChange={e => update(item.id, { period: e.target.value })} className={input} /></label><label className="text-xs text-slate-600">Valor (R$)<QuickSumInput><input data-collab-field={rowField(costsOnly?'costs':'revenues',item.id,'amount')} aria-label={`Valor da receita ${index + 1}`} type="number" min="0" step="0.01" value={item.amount} disabled={disabled} onChange={e => update(item.id, { amount: Math.max(0, Number(e.target.value) || 0) })} className={input} /></QuickSumInput></label>{!costsOnly && <label className="flex items-center gap-2 text-xs sm:col-span-2"><input data-collab-field={rowField(costsOnly?'costs':'revenues',item.id,'discountFromRefund')} type="checkbox" checked={item.discountFromRefund&&!isOutsideClientResponsibility(item,saleDate)} disabled={disabled||isOutsideClientResponsibility(item,saleDate)} onChange={e => update(item.id, { discountFromRefund: e.target.checked })} />Descontar da restituição</label>}<button type="button" disabled={disabled} onClick={() => onChange(items.filter(row => row.id !== item.id))} className="text-right text-xs font-semibold text-rose-700">Remover receita {index + 1}</button></div>)}{costsOnly&&<label className="block text-xs">Tipo para adicionar<SearchableSelect aria-label="Tipo de custa para adicionar" value={newType?.id||''} disabled={disabled} onChange={e=>setSelectedType(e.target.value)} className={input}>{options.map(type=><option key={type.id} value={type.id}>{type.label}</option>)}</SearchableSelect></label>}<button type="button" disabled={disabled || (costsOnly&&!newType)} onClick={() => onChange([...visibleItems, { id: crypto.randomUUID(),costTypeId:costsOnly?newType?.id:undefined, description: costsOnly?newType?.label||'':'', period: '', amount: 0, discountFromRefund: false }])} className="rounded-md border border-blue-300 bg-white px-3 py-2 text-xs font-bold text-blue-700 disabled:opacity-50">Adicionar receita</button><p className="text-xs">{costsOnly ? 'Total das custas (base + receitas):' : 'Total de receitas:'} <strong>{formatBRL(base + additionalRevenueTotal(visibleItems,false,saleDate))}</strong>{!costsOnly && <> · A descontar: <strong>{formatBRL(additionalRevenueTotal(visibleItems, true,saleDate))}</strong></>}</p></section>;
}
