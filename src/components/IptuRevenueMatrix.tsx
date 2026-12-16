import {isOutsideClientResponsibility,normalizeSaleDate} from '../utils/revenueResponsibility';
import React from 'react';
import type {AnnualRevenue} from '../types';
import {classifyMunicipalRevenue,MUNICIPAL_REVENUE_COLUMNS,updateMunicipalRevenue,revenueShareDisplay,parseAdditionalMunicipalYear} from '../utils/iptuRevenueMatrix';
import {QuickSumInput} from './QuickSumInput';
import {isIptuCost,type optionalIptuPeriod} from '../utils/administrativeCharges';
import {formatBRL} from '../utils/processCalculations';

interface Props{
 saleDate?:string;
 items:AnnualRevenue[];
 currentYear:number;
 annualBase:number;
 calculation?:ReturnType<typeof optionalIptuPeriod>;
 onChange?:(items:AnnualRevenue[])=>void;
 disabled?:boolean;
 autoExpandYears?:boolean;
 showAdvancedDetails?:boolean;
}
/** One row per fiscal year. Saved/custom revenues remain editable in the detail section. */
export function IptuRevenueMatrix({saleDate='',items,currentYear,annualBase,calculation,onChange,disabled=false,autoExpandYears=false,showAdvancedDetails=true}:Props){
 const [extraYears,setExtraYears]=React.useState<number[]>([]);
 const [yearDraft,setYearDraft]=React.useState('');
 const historic=items.filter(i=>!isIptuCost(i)).map(i=>i.year).filter((y):y is number=>Number.isInteger(y)&&y!==undefined&&y<currentYear);
 const years=[...new Set([currentYear,...Array.from({length:5},(_,i)=>currentYear-i-1),...historic,...extraYears])].filter(y=>y>=1900&&y<=currentYear).sort((a,b)=>b-a);
 const requestedYear=parseAdditionalMunicipalYear(yearDraft,currentYear);
 const oldest=years[years.length-1];
 if(autoExpandYears&&oldest>1900&&items.some(item=>(item.year??currentYear)===oldest&&classifyMunicipalRevenue(item)!==null&&item.amount>0))years.push(oldest-1);
 const addYear=()=>{
  if(disabled||requestedYear===null||years.includes(requestedYear))return;
  setExtraYears(old=>[...new Set([...old,requestedYear])]);
  setYearDraft('');
 };
 return <section aria-label="Tabela de receitas municipais por exercício" className="space-y-2">
  <h5 className="font-bold text-slate-800">Receitas por exercício — IPTU, lixo, CIP e honorários</h5>
  <p className="text-xs text-slate-600">O exercício da data de cálculo aplica automaticamente o proporcional por dias para IPTU, lixo e CIP anuais; honorários são lançados integralmente. Exercícios anteriores entram integralmente, exceto os anos até o da venda, quando informada. Informe o valor total de cada receita uma única vez. A divisão Cliente/Empresa aparece somente quando ambos possuem valor. Receitas integrais usam a cor do responsável. Exercícios vermelhos são informativos para a empresa e não reduzem a restituição. {showAdvancedDetails?'Valores adicionais e legados continuam disponíveis no detalhamento abaixo.':'O último exercício preenchido libera automaticamente o ano anterior.'}</p>
  <div className="flex flex-wrap items-end gap-2">
   <label className="text-xs text-slate-700">Outro exercício (se necessário)
    <input type="number" aria-label="Adicionar exercício à tabela de receitas" min="1900" max={currentYear-1} step="1" disabled={disabled} value={yearDraft} onChange={e=>setYearDraft(e.target.value)} onKeyDown={e=>{if(e.key==='Enter'){e.preventDefault();addYear();}}} className="ml-2 w-24 rounded border p-1.5 text-xs"/>
   </label>
   <button type="button" disabled={disabled||requestedYear===null||years.includes(requestedYear)} onClick={addYear} className="rounded border border-blue-300 px-3 py-1.5 text-xs font-semibold text-blue-700 disabled:opacity-50">Adicionar exercício</button>
   {requestedYear!==null&&years.includes(requestedYear)&&<span role="status" className="text-xs text-slate-500">Exercício já disponível na tabela.</span>}
  </div>
  {calculation&&!calculation.responsibilityConfirmed&&<p role="status" className="text-xs font-semibold text-amber-600">Informe datas válidas de venda e cálculo para confirmar a divisão Cliente/Empresa.</p>}
  <div className="max-h-96 overflow-auto rounded border border-slate-300">
   <table className="w-full min-w-[960px] border-collapse bg-white text-xs">
    <thead className="sticky top-0 bg-slate-200"><tr><th scope="col" className="border p-2 text-left">Ano / exercício</th>{MUNICIPAL_REVENUE_COLUMNS.map(c=><th scope="col" key={c.kind} className="border p-2 text-center">{c.label} (R$)<span className="block text-[10px] font-normal">Total informado</span></th>)}</tr></thead>
    <tbody>{years.map(year=>{
     const responsibility=!normalizeSaleDate(saleDate)?'unknown':isOutsideClientResponsibility({year},saleDate)?'outside':'client';
     return <tr key={year} className="ft-revenue-responsibility-row" data-responsibility={responsibility} data-calculation-year={year===currentYear?'true':undefined}>
     <th scope="row" className="border p-2 text-left">{year}<span className="block text-[10px] ft-revenue-responsibility-label">{responsibility==='outside'?'Fora da responsabilidade do cliente':responsibility==='client'?(year===currentYear?'Responsabilidade proporcional — Cliente / Empresa':'De responsabilidade do cliente'):'Responsabilidade não definida — informe a data da venda'}</span>{year===currentYear&&<span className="block text-[10px]">Ano de cálculo</span>}</th>
     {MUNICIPAL_REVENUE_COLUMNS.map(({kind,label})=>{
      const rows=items.filter(i=>(i.year??currentYear)===year&&classifyMunicipalRevenue(i)===kind);
      const showLegacy=kind==='iptu'&&year===currentYear&&!items.some(item=>!isIptuCost(item))&&annualBase>0;
      return <td key={kind} className="border p-1 align-top">
       {/* A primeira célula existe antes de receber ID. Sua chave deve permanecer estável após a primeira digitação. */}
       {(rows.length?rows:[null]).map((item,i)=>{
        const split=item?calculation?.itemResults.find(r=>r.id===item.id):showLegacy?calculation:undefined;
        const display=revenueShareDisplay(split&&responsibility==='outside'&&!item?{...split,outsideClientResponsibility:true}:split);
        const amountLabel=label+' '+year+(rows.length>1?' lançamento '+(i+1):'');
        return <div key={i===0?'primary-'+kind+'-'+year:item?.id||kind+year+i} className="mb-1">
        {rows.length>1&&<span className="text-[10px] text-slate-500">{item?.description||label} {i+1}</span>}
        <div className="rounded" data-revenue-share={display==='client'||display==='company'?display:undefined}><QuickSumInput><input aria-label={`${label} ${year}${rows.length>1?' lançamento '+(i+1):''}`} type="number" inputMode="decimal" step="0.01" min="0" disabled={disabled||!onChange} placeholder="—" value={item?.amount??(showLegacy?annualBase:'')} onChange={e=>{
         const value=e.target.value===''?0:Number(e.target.value);
         if(Number.isFinite(value)&&value>=0){
          if(autoExpandYears&&!item&&!showLegacy&&value===0)return;
          onChange?.(updateMunicipalRevenue(items,year,kind,value,currentYear,annualBase,item?.id));
          if(autoExpandYears&&year===years[years.length-1]&&year>1900&&value>0)setExtraYears(old=>[...new Set([...old,year-1])]);
         }
        }} className="w-full min-w-0 rounded border border-transparent bg-transparent p-1.5 text-right text-xs text-slate-900 hover:border-slate-400 focus:border-blue-500 focus:bg-white"/></QuickSumInput></div>
        {display==='split'&&split&&<div className="mt-1 grid grid-cols-2 gap-1 text-[10px] tabular-nums" data-revenue-split="true">
         <div className="min-w-0 rounded border p-1 text-center" data-revenue-share="client"><span className="block font-semibold">Cliente</span><output aria-label={amountLabel+' — Cliente'} className="block font-bold">{formatBRL(split.clientAmount)}</output></div>
         <div className="min-w-0 rounded border p-1 text-center" data-revenue-share="company"><span className="block font-semibold">Empresa</span><output aria-label={amountLabel+' — Empresa'} className="block font-bold">{formatBRL(split.companyAmount)}</output></div>
        </div>}
        {display==='client'&&<span className="block text-[10px] font-semibold" data-revenue-owner="client">{item?.costTypeId==='iptu-cost'?'Custa integral do cliente':'Cliente — integral'}</span>}
        {display==='company'&&split&&<p className="mt-1 rounded border p-1 text-[10px]" data-revenue-share="company" data-company-note="true">Empresa: <strong>{formatBRL(split.companyAmount)}</strong> — não descontado.</p>}
       </div>})}
      </td>;
     })}
    </tr>;})}</tbody>
   </table>
  </div>
 </section>;
}
