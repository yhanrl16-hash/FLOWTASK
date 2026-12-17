import {SearchableSelect} from './SearchableSelect';

import {isOutsideClientResponsibility,revenueYear} from '../utils/revenueResponsibility';
import {rowField} from '../utils/fieldPresence';
import {IptuRevenueMatrix} from './IptuRevenueMatrix';
import {classifyMunicipalRevenue,revenueShareDisplay} from '../utils/iptuRevenueMatrix';
import {QuickSumInput} from './QuickSumInput';
import {allowedCostTypes,allowedCostItems} from '../services/formCatalog';
import type {CostType} from '../services/formCatalog';
import {useFormCatalog} from './ConfiguredProcessFields';
import type {ProcessCategory} from '../types';
import React from 'react';
import type { AdditionalRevenue, AnnualRevenue } from '../types';
import { optionalIptuPeriod, calculationDateFromDays, additionalRevenueTotal, isAutomaticAnnualMunicipalRevenue, isIptuCost } from '../utils/administrativeCharges';
import { formatBRL } from '../utils/processCalculations';
import { NewBadge } from './NewBadge';
const input = 'mt-1 w-full rounded-md border border-slate-300 bg-white p-2 text-xs text-slate-800';
type IptuProps = { simplifyLaunches?:boolean; originalPeriodAmount?:number; originalPeriodAsOf?:string; onOriginalPeriod?:(amount:number|undefined,asOf:string)=>void; saleDate?:string; onSaleDate?:(value:string)=>void; divisor?:number; onDivisor?:(value:number)=>void; clientName?:string; enterprise?:string; sale?:string; category?: ProcessCategory; date: string; startDate?: string; items?: AnnualRevenue[]; annualBase: number; rate: number; includeAdminFee?:boolean; onIncludeAdminFee?:(checked:boolean)=>void; onDate: (v: string) => void; onStartDate?: (v: string) => void; onItems?: (v: AnnualRevenue[]) => void; onBase: (v: number) => void; onRate: (v: number) => void; disabled?: boolean };
export function IptuPeriodFields({ saleDate='',onSaleDate, divisor=360,onDivisor, clientName,enterprise,sale, category, date, startDate = '', items = [], annualBase, rate, includeAdminFee=true,onIncludeAdminFee, onDate, onStartDate, onItems, onBase, onRate, disabled = false, simplifyLaunches=false }: IptuProps) {
  const catalog=useFormCatalog();
  const options=allowedCostTypes('iptu',category,catalog);
  const [selectedType,setSelectedType]=React.useState('iptu');
  const newType=options.find(t=>t.id===selectedType)||options[0];
  const visibleAnnualItems=category?allowedCostItems(items,category):items;
  const effectiveRate=includeAdminFee?rate:0;
  const result = optionalIptuPeriod(date, annualBase, effectiveRate, startDate, visibleAnnualItems,divisor,saleDate);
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
  const currentAmount=result.itemResults.some(item=>!item.isCost)?result.itemResults.filter(item=>!item.isCost&&item.year===result.year).reduce((sum,item)=>sum+Math.round(item.calculatedAmount*100),0)/100:result.proportionalAmount;
  const annualCurrentYear=result.itemResults.filter(item=>item.year===result.year&&['iptu','lixo'].includes(classifyMunicipalRevenue(item) ?? '')&&!item.outsideClientResponsibility);
  const annualIptuAndWaste=annualCurrentYear.reduce((sum,item)=>sum+Math.round(item.amount*100),0)/100;
  const proportionalIptuAndWaste=annualCurrentYear.reduce((sum,item)=>sum+Math.round(item.calculatedAmount*100),0)/100;
  const canUseProportional=(item:AnnualRevenue)=>{
    const type=options.find(t=>t.id===item.costTypeId);
    const kind=classifyMunicipalRevenue(item);
    if(isIptuCost(item)||kind==='honorarios')return false;
    return type?type.calculationMode==='annual_proportional':kind==='iptu'||kind==='lixo'||kind==='cip'||item.calculationMode==='annual_proportional';
  };
  const integralCurrent=annualCurrentYear.filter(item=>!item.isProportional&&item.amount>0);
  const allCurrentProportional=annualCurrentYear.every(item=>item.isProportional);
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
      {!items.some(item=>!isIptuCost(item)) && <label className="text-xs text-slate-600">Valor base anual (R$)<QuickSumInput><input data-collab-field="admin.iptuAnnualBase" aria-label="Valor base anual do IPTU" type="number" min="0" step="0.01" value={annualBase} disabled={disabled} onChange={e => onBase(Math.max(0, Number(e.target.value) || 0))} className={input} /></QuickSumInput></label>}
      <label className="text-xs text-slate-600">Divisor do proporcional (dias)<NewBadge feature="editable-iptu-divisor-v1" label="Divisor configurável por processo"/><input data-collab-field="admin.iptuDivisor" aria-label="Divisor do proporcional IPTU" type="number" min="0.01" step="any" value={divisor} disabled={disabled||!onDivisor} onChange={e=>{const value=Number(e.target.value);if(Number.isFinite(value)&&value>0)onDivisor?.(value);}} className={input}/><span className="mt-1 block text-[11px]">Padrão: 360 dias (comercial); 365 ou 366 também são permitidos. Não altera a contagem de dias entre as datas.</span>{onDivisor&&<button type="button" disabled={disabled} onClick={()=>onDivisor(360)} className="mt-1 text-xs font-semibold text-blue-700 underline">Usar ano comercial: 360 dias</button>}</label>
      <div className="space-y-1"><label className="text-xs text-slate-600">Taxa administrativa (%) — definida nas Configurações<input aria-label="Taxa administrativa do IPTU" type="number" value={rate} readOnly disabled className={input} /></label>
      {onIncludeAdminFee&&<label className="flex items-center gap-2 text-xs font-semibold text-slate-800"><input type="checkbox" aria-label="Incluir taxa administrativa no cálculo do IPTU" checked={includeAdminFee} disabled={disabled} onChange={e=>onIncludeAdminFee(e.target.checked)}/>Incluir taxa administrativa no cálculo do IPTU</label>}
      {onIncludeAdminFee&&<p className="text-xs"> {includeAdminFee?'Taxa incluída conforme o percentual configurado.':'Taxa não incluída — 0% aplicado neste processo.'}</p>}
      </div>
    </div>
    <p className="text-xs font-semibold">Diferença entre as datas + 1 (divisor {divisor} dias): <output aria-label="Dias inclusivos do IPTU">{result.daysElapsed} dias</output></p>
    {daysError && <p role="alert" className="text-xs text-rose-700">{daysError} A data anterior foi mantida.</p>}
    {result.error && <p role="alert" className="text-xs text-rose-700">{result.error}</p>}
    <p className="text-xs text-slate-600">IPTU, lixo e CIP anuais do exercício da data de cálculo são proporcionais automaticamente. {!simplifyLaunches&&'Nos detalhes avançados, desmarque “Usar data de cálculo” somente se o valor já for o montante devido. '} Exercícios anteriores e honorários permanecem integrais; outras receitas respeitam sua marcação. O proporcional usa os dias corridos inclusivos divididos pelo divisor informado ({divisor} dias), limitado a 100% da receita. A parcela da empresa é o complemento do valor informado. Quando incluída, a taxa administrativa incide somente sobre a parcela tributária do cliente. Custas de IPTU são integrais e ficam fora dessa base. Valores não preenchidos não são lançados. Campos opcionais.</p>
    {annualCurrentYear.length>0&&<div className="grid gap-2 rounded-lg border border-blue-300 bg-slate-900/80 p-3 text-xs text-slate-100 sm:grid-cols-3" aria-label="Conferência da base anual da planilha">
      <div><span className="block text-slate-300">IPTU + lixo anual ({result.year})</span><strong className="text-sm">{formatBRL(annualIptuAndWaste)}</strong></div>
      <div><span className="block text-slate-300">Dias proporcionais</span><strong className="text-sm">{result.daysElapsed}/{result.calculationYearDays}</strong></div>
      <div><span className="block text-slate-300">{allCurrentProportional?'IPTU + lixo proporcional':'IPTU + lixo — valor aplicado'}</span><strong className="text-sm">{formatBRL(proportionalIptuAndWaste)}</strong></div>
      {integralCurrent.length>0&&<p role="status" className="sm:col-span-3 text-amber-300 font-semibold">Há lançamento(s) do exercício em modo integral. Confira se os valores já correspondem ao montante devido. {!simplifyLaunches&&'Se forem anuais, marque Usar data de cálculo nos detalhes avançados.'}</p>}
    </div>}
    <IptuRevenueMatrix saleDate={saleDate} items={visibleAnnualItems} currentYear={result.year} annualBase={annualBase} calculation={result} onChange={onItems?next=>{const visibleIds=new Set(visibleAnnualItems.map(item=>item.id));onItems([...next,...items.filter(item=>!visibleIds.has(item.id))]);}:undefined} disabled={disabled} autoExpandYears={simplifyLaunches} showAdvancedDetails={!simplifyLaunches}/>
    {!simplifyLaunches&&<details className="rounded-lg border border-slate-300 bg-white p-3"><summary className="cursor-pointer text-xs font-bold text-blue-800">Detalhes avançados dos lançamentos ({items.length})</summary><div className="mt-3 space-y-3">
    {result.itemResults.map((item, i) => <div key={item.id} className="grid grid-cols-1 gap-2 rounded-lg border bg-white p-3 sm:grid-cols-2">
      <label className="text-xs">Tipo de receita / custa<SearchableSelect data-collab-field={rowField('iptu',item.id,'costTypeId')} aria-label={`Tipo IPTU ${i+1}`} value={item.costTypeId || ''} disabled={disabled} onChange={e=>{const type=options.find(t=>t.id===e.target.value);if(type)update(item.id,{costTypeId:type.id,description:type.label,calculationMode:type.calculationMode,useCalculationDate:type.calculationMode==='integral'?false:item.useCalculationDate,annualCalculationOverride:'auto'});}} className={input}><option value="">Receita informada manualmente</option>{item.costTypeId&&!options.some(t=>t.id===item.costTypeId)&&<option value={item.costTypeId}>{item.description} (salvo)</option>}{options.map(type=><option key={type.id} value={type.id}>{type.label}</option>)}</SearchableSelect></label>
      <label className="text-xs">Receita<input data-collab-field={rowField('iptu',item.id,'description')} aria-label={`Receita IPTU ${i + 1}`} value={item.description} disabled={disabled} onChange={e => update(item.id, {description: e.target.value})} className={input} /></label>
      <label className="text-xs">Ano / exercício<input data-collab-field={rowField('iptu',item.id,'year')} aria-label={`Ano IPTU ${i + 1}`} type="number" min="1900" max="9999" step="1" value={item.year ?? ''} disabled={disabled || !onItems} onChange={e=>{const value=e.target.value;if(value===''){update(item.id,{year:undefined});return;}const year=Number(value);if(Number.isInteger(year)&&year>=0&&year<=9999)update(item.id,{year});}} className={input} /></label>
      <label className="text-xs">{item.isProportional||(item.useCalculationDate && item.calculationMode!=='integral'&&item.annualCalculationOverride!=='integral')?'Valor anual (R$)':'Valor integral (R$)'}<QuickSumInput><input data-revenue-share={revenueShareDisplay(item)==='client'?'client':revenueShareDisplay(item)==='company'?'company':undefined} data-collab-field={rowField('iptu',item.id,'amount')} aria-label={`Valor IPTU ${i + 1}`} type="number" min="0" step="0.01" value={item.amount} disabled={disabled} onChange={e => update(item.id, {amount: Math.max(0, Number(e.target.value) || 0)})} className={input} /></QuickSumInput></label>
      <label className="flex items-center gap-2 text-xs"><input data-collab-field={rowField('iptu',item.id,'useCalculationDate')} type="checkbox" aria-label={`Usar data de cálculo IPTU ${i+1}`} checked={!item.isCost&&item.annualCalculationOverride!=='integral'&&(item.isProportional||(item.useCalculationDate===true&&item.calculationMode!=='integral'))} disabled={disabled||!onItems||item.isCost||item.outsideClientResponsibility||(!canUseProportional(item)&&!isAutomaticAnnualMunicipalRevenue(item)&&item.calculationMode==='integral')} onChange={e=>{if(item.isCost)return;if(e.target.checked&&!canUseProportional(item)&&!isAutomaticAnnualMunicipalRevenue(item)&&item.calculationMode==='integral')return;update(item.id,{useCalculationDate:e.target.checked,annualCalculationOverride:e.target.checked?'auto':'integral',...(e.target.checked?{calculationMode:'annual_proportional' as const}:{})});}}/>Usar data de cálculo (proporcional)<NewBadge feature="iptu-explicit-proportional-v1" label="Proporcional automático no exercício da receita anual"/></label>
      <p className="text-xs font-semibold">{item.outsideClientResponsibility?'Não é responsabilidade do cliente — não descontado':item.future?'Exercício posterior ao cálculo: não somado':item.isProportional?'Proporcional: '+formatBRL(item.calculatedAmount):'Integral: '+formatBRL(item.calculatedAmount)}</p>
      {revenueShareDisplay(item)==='split'&&<div className="grid grid-cols-2 gap-2 text-xs sm:col-span-2" data-revenue-split="true"><div className="rounded border p-2" data-revenue-share="client">Cliente: <output className="font-bold">{formatBRL(item.clientAmount)}</output></div><div className="rounded border p-2" data-revenue-share="company">Empresa: <output className="font-bold">{formatBRL(item.companyAmount)}</output></div></div>}
      {revenueShareDisplay(item)==='company'&&<p className="rounded border p-2 text-xs sm:col-span-2" data-revenue-share="company" data-company-note="true">Empresa: <strong>{formatBRL(item.companyAmount)}</strong> — não descontado da restituição.</p>}
      <button type="button" disabled={disabled} onClick={() => onItems?.(items.filter(row => row.id !== item.id))} className="text-xs text-rose-700">Remover receita IPTU {i + 1}</button>
    </div>)}
    <label className="block text-xs">Tipo para adicionar<NewBadge feature="cost-type-menu-v1" label="Menu de tipos de custas"/><SearchableSelect aria-label="Tipo de receita IPTU para adicionar" value={newType?.id || ''} disabled={disabled} onChange={e=>setSelectedType(e.target.value)} className={input}>{options.map(type=><option key={type.id} value={type.id}>{type.label}</option>)}</SearchableSelect></label>
    <button type="button" disabled={disabled || !newType} onClick={() => newType && onItems?.([...items, {id: crypto.randomUUID(), costTypeId:newType.id,calculationMode:newType.calculationMode,useCalculationDate:newType.calculationMode==='annual_proportional',description: newType.label, period: '', year: result.year, amount: items.some(item=>!isIptuCost(item)) || newType.calculationMode==='integral' ? 0 : annualBase}])} className="rounded border border-emerald-400 bg-white px-3 py-2 text-xs font-bold text-emerald-800">Adicionar receita de IPTU / demais receitas</button>
    </div></details>}
    {simplifyLaunches&&visibleAnnualItems.some(item=>!isIptuCost(item)&&classifyMunicipalRevenue(item)===null)&&<div className="rounded border border-slate-300 bg-white p-2 text-xs"><p className="font-semibold">Outras receitas já registradas (preservadas)</p>{visibleAnnualItems.filter(item=>!isIptuCost(item)&&classifyMunicipalRevenue(item)===null).map(item=><p key={item.id}>{item.description} — {item.year??item.period} — {formatBRL(item.amount)}</p>)}</div>}
    {revenueShareDisplay(result)==='split'&&<div className="grid grid-cols-1 gap-2 rounded-lg border p-2 text-xs sm:grid-cols-3" aria-label="Totais da divisão de responsabilidade"><div className="rounded border p-2">Total das receitas <strong className="block">{formatBRL(result.totalRevenueAmount)}</strong></div><div className="rounded border p-2" data-revenue-share="client">Cliente — antes da taxa <strong className="block">{formatBRL(result.clientAmount)}</strong></div><div className="rounded border p-2" data-revenue-share="company">Empresa — sem desconto na restituição <strong className="block">{formatBRL(result.companyAmount)}</strong></div></div>}
    {revenueShareDisplay(result)==='company'&&<p className="rounded border p-2 text-xs" data-revenue-share="company" data-company-note="true">Total de responsabilidade da empresa: <strong>{formatBRL(result.companyAmount)}</strong> — sem desconto na restituição.</p>}
    <table className="w-full border-collapse text-xs"><tbody>{[
      ['IPTU e receitas em aberto — sem custas e sem taxa',result.proportionalAmount],
      [`Valor competente ao ano do distrato (${result.year})`,currentAmount],
      [`Taxa administrativa (${effectiveRate}%)${includeAdminFee?'':' — não incluída'}`,result.adminFeeAmount],
      [includeAdminFee?'IPTU em aberto com taxa administrativa — sem custas':'IPTU em aberto — sem custas e sem taxa',result.totalPendingAmount],
    ].map(([label,value],i)=><tr key={String(label)} className={i===3?'border-y-2 border-slate-800 bg-white font-bold text-slate-950':'border-b border-slate-300 bg-white/70 text-slate-700'}><th className="p-2 text-left font-medium">{label}</th><td className="p-2 text-right font-semibold tabular-nums">{formatBRL(Number(value))}</td></tr>)}</tbody></table>
    
    <p className="rounded-lg border border-slate-400 p-2 text-xs font-bold">Custas de IPTU lançadas na ficha (integrais, sem taxa): {formatBRL(result.iptuCostsAmount)}</p>
    {/* O quadro informativo do IPTU atualizado foi retirado a pedido.
        O divisor continua editável acima e as referências históricas já salvas
        permanecem no processo, sem impactar o cálculo financeiro. */}
  </section>;
}
export function AdditionalRevenueFields({
 saleDate='',items,onChange,disabled=false,title='Outras receitas',costsOnly=false,base=0,category,onAddIptuType,iptuItems=[],onIptuItemsChange,onOpenIptu,linkedCosts=[]
}:{
 saleDate?:string;items:AdditionalRevenue[];onChange:(items:AdditionalRevenue[])=>void;
 disabled?:boolean;title?:string;costsOnly?:boolean;base?:number;category?:ProcessCategory;
 onAddIptuType?:(type:CostType)=>void;
 iptuItems?:AnnualRevenue[];onIptuItemsChange?:(items:AnnualRevenue[])=>void;onOpenIptu?:()=>void;
 linkedCosts?:{id:string;label:string;amount:number;onChange:(value:number)=>void}[];
}) {
 const catalog=useFormCatalog();
 const regularTypes=allowedCostTypes('custas',category,catalog);
 const iptuTypes=allowedCostTypes('iptu',category,catalog);
 // Os tipos continuam em seus grupos financeiros canônicos. O formulário
 // oferece ambos os grupos e encaminha os tipos IPTU para a ficha apropriada.
 const allTypes=costsOnly&&onAddIptuType?[...regularTypes,...iptuTypes]:regularTypes;
 const [selectedType,setSelectedType]=React.useState('');
 const newType=allTypes.find(type=>type.id===selectedType)||allTypes[0];
 const visibleItems=category?allowedCostItems(items,category):items;
 // Exibir a mesma custa da ficha de IPTU, sem criar uma segunda cópia financeira.
 const municipalCosts=costsOnly&&onIptuItemsChange?iptuItems.filter(isIptuCost):[];
 const visibleRows=[...visibleItems.map(item=>({item,source:'regular' as const})),...municipalCosts.map(item=>({item:{...item,discountFromRefund:false},source:'iptu' as const}))];
 const update=(id:string,patch:Partial<AdditionalRevenue>,source:'regular'|'iptu'='regular')=>{
  if(source==='iptu'){
   const {description,amount}=patch;
   onIptuItemsChange?.(iptuItems.map(item=>item.id===id?{...item,...(description!==undefined?{description}:{}),...(amount!==undefined?{amount}:{} )}:item));
   return;
  }
  onChange(items.map(item=>item.id===id?{...item,...patch}:item));
 };
 const remove=(id:string,source:'regular'|'iptu')=>source==='iptu'?onIptuItemsChange?.(iptuItems.filter(row=>row.id!==id)):onChange(items.filter(row=>row.id!==id));
 const add=()=>{
  if(costsOnly){
   if(!newType)return;
   if(newType.group==='iptu'){onAddIptuType?.(newType);if(newType.id!=='iptu-cost')onOpenIptu?.();return;}
  }
  onChange([...items,{id:crypto.randomUUID(),costTypeId:costsOnly?newType?.id:undefined,
   description:costsOnly?newType?.label||'':'',period:'',amount:0,discountFromRefund:false}]);
 };
 return <section className="space-y-3 rounded-lg border border-blue-200 bg-blue-50/30 p-3">
  <h4 className="text-sm font-bold text-blue-900">{title}<NewBadge feature={costsOnly?'cost-revenues-v2':'additional-revenues-v1'} label="Receitas e custas configuráveis"/></h4>
  <p className="text-xs text-slate-600">{costsOnly
   ?'Selecione qualquer tipo ativo do catálogo. Custas administrativas e custas de IPTU podem ser editadas aqui, sem ano ou período. As custas de IPTU permanecem vinculadas à ficha de IPTU; receitas anuais são editadas naquela ficha.'
   :'Campos opcionais. Marque apenas as receitas que devem ser descontadas da restituição.'}</p>
  {costsOnly&&linkedCosts.map(item=><div key={item.id} className="grid grid-cols-1 gap-2 rounded-lg border p-3 sm:grid-cols-3"><div className="text-xs font-semibold">{item.label}<p className="font-normal">Vinculado ao campo de origem</p></div><label className="text-xs">Valor (R$)<QuickSumInput><input aria-label={item.label+' — valor vinculado'} type="number" min="0" step="0.01" value={item.amount} disabled={disabled} onChange={e=>item.onChange(Math.max(0,Number(e.target.value)||0))} className={input}/></QuickSumInput></label><button type="button" disabled={disabled} onClick={()=>item.onChange(0)} className="text-xs font-semibold text-rose-700">Remover valor vinculado</button></div>)}
  {visibleRows.map(({item,source},index)=><div key={source+':'+item.id} data-cost-source={source} className="grid grid-cols-1 gap-2 rounded-lg border border-slate-200 bg-white p-3 sm:grid-cols-3">
   {costsOnly&&<label className="text-xs text-slate-600">Tipo de custa
    <SearchableSelect data-collab-field={rowField(source==='iptu'?'iptu':'costs',item.id,'costTypeId')}
     aria-label={`Tipo de custa ${index+1}`} value={source==='iptu'?'iptu-cost':item.costTypeId||''}
     disabled={disabled||source==='iptu'} onChange={e=>{const type=regularTypes.find(t=>t.id===e.target.value);if(type)update(item.id,{costTypeId:type.id,description:type.label},source);}}
     className={input}>
     <option value="">Custa informada manualmente</option>
     {source==='iptu'?<option value="iptu-cost">Custas de IPTU</option>:<>{item.costTypeId&&!regularTypes.some(t=>t.id===item.costTypeId)&&<option value={item.costTypeId}>{item.description} (salvo)</option>}{regularTypes.map(type=><option key={type.id} value={type.id}>{type.label}</option>)}</>}
    </SearchableSelect>
   </label>}
   <label className="text-xs text-slate-600">Receita / descrição
    <input data-collab-field={rowField(source==='iptu'?'iptu':costsOnly?'costs':'revenues',item.id,'description')}
     aria-label={`Descrição da receita ${index+1}`} value={item.description}
     disabled={disabled} onChange={e=>update(item.id,{description:e.target.value},source)} className={input}/>
   </label>
   {!costsOnly&&<>
    <label className="text-xs text-slate-600">Ano / exercício
     <input aria-label={`Ano da receita ${index+1}`} type="number" min="1900" max="9999" step="1"
      value={item.year??''} disabled={disabled}
      onChange={e=>update(item.id,{year:e.target.value?Number(e.target.value):undefined})} className={input}/>
    </label>
    {isOutsideClientResponsibility(item,saleDate)&&<p className="text-xs font-bold text-amber-800">Não é responsabilidade do cliente — não descontada.</p>}
    {saleDate&&revenueYear(item)===undefined&&<p className="text-xs text-amber-800">Informe o exercício para conferir a responsabilidade. Sem ano identificável, não há exclusão automática.</p>}
    <label className="text-xs text-slate-600">Período
     <input data-collab-field={rowField('revenues',item.id,'period')} aria-label={`Período da receita ${index+1}`}
      placeholder="Ex.: janeiro a março/2026" value={item.period} disabled={disabled}
      onChange={e=>update(item.id,{period:e.target.value})} className={input}/>
    </label>
   </>}
   <label className="text-xs text-slate-600">Valor (R$)<QuickSumInput>
    <input data-collab-field={rowField(source==='iptu'?'iptu':costsOnly?'costs':'revenues',item.id,'amount')}
     aria-label={`Valor da receita ${index+1}`} type="number" min="0" step="0.01"
     value={item.amount} disabled={disabled}
     onChange={e=>update(item.id,{amount:Math.max(0,Number(e.target.value)||0)},source)} className={input}/>
   </QuickSumInput></label>
   {!costsOnly&&<label className="flex items-center gap-2 text-xs sm:col-span-2">
    <input data-collab-field={rowField('revenues',item.id,'discountFromRefund')} type="checkbox"
     checked={Boolean(item.discountFromRefund)&&!isOutsideClientResponsibility(item,saleDate)}
     disabled={disabled||isOutsideClientResponsibility(item,saleDate)}
     onChange={e=>update(item.id,{discountFromRefund:e.target.checked})}/>Descontar da restituição
   </label>}
   <button type="button" disabled={disabled} onClick={()=>remove(item.id,source)}
    className="text-right text-xs font-semibold text-rose-700">Remover receita {index+1}</button>
  </div>)}
  {municipalCosts.length>0&&<p className="text-xs font-semibold">Custas de IPTU lançadas na ficha: {formatBRL(municipalCosts.reduce((sum,item)=>sum+Math.round(Math.max(0,item.amount)*100),0)/100)} — compõem exclusivamente a soma das custas, sem taxa administrativa.</p>}
  {costsOnly&&<label className="block text-xs">Tipo de custa para adicionar (todos os grupos)
   <SearchableSelect aria-label="Tipo de custa para adicionar" value={newType?.id||''}
    disabled={disabled} onChange={e=>setSelectedType(e.target.value)} className={input}>
    {regularTypes.length>0&&<optgroup label="Cartório / outras custas">{regularTypes.map(type=><option key={type.id} value={type.id}>{type.label}</option>)}</optgroup>}
    {onAddIptuType&&iptuTypes.length>0&&<optgroup label="IPTU / custas de IPTU">{iptuTypes.map(type=><option key={type.id} value={type.id}>{type.label}</option>)}</optgroup>}
   </SearchableSelect>
  </label>}
  <button type="button" disabled={disabled||(costsOnly&&!newType)} onClick={add}
   className="rounded-md border border-blue-300 bg-white px-3 py-2 text-xs font-bold text-blue-700 disabled:opacity-50">
   {costsOnly?'Adicionar custa':'Adicionar receita'}
  </button>
  <p className="text-xs">{costsOnly?'Total das custas (base + receitas):':'Total de receitas:'}
   <strong>{formatBRL(costsOnly?base+[...visibleItems,...municipalCosts,...linkedCosts].reduce((sum,item)=>sum+Math.round(Math.max(0,item.amount)*100),0)/100:base+additionalRevenueTotal(visibleItems,false,saleDate))}</strong>
   {!costsOnly&&<> · A descontar: <strong>{formatBRL(additionalRevenueTotal(visibleItems,true,saleDate))}</strong></>}
  </p>
 </section>;
}
