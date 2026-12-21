import {CurrencyInput} from './CurrencyInput';
import React,{useState} from 'react';
import type {RetentionEntry} from '../utils/retentionBreakdown';
import {totalRetentionPercent,validateMixedRetention,fixedEntryAmount,retentionEquivalentPercent,retentionEntryPercent,retentionSubtotal} from '../utils/retentionBreakdown';
import {RetentionPercentageInput,formatRetentionPercentage} from './RetentionPercentageInput';
type Props={primary:number;entries:RetentionEntry[];onEntries:(rows:RetentionEntry[])=>void;totalPaid:number;disabled?:boolean;calculatedTotal?:number;contractBase?:boolean;paidAmount?:number;subtotalBasis?:boolean};
const money=(value:number)=>value.toLocaleString('pt-BR',{style:'currency',currency:'BRL'});
export function AdditionalRetentionFields({primary,entries,onEntries,totalPaid,disabled=false,calculatedTotal,contractBase=false,paidAmount,subtotalBasis=false}:Props){
 const [error,setError]=useState('');
 const total=totalRetentionPercent(primary,entries);
 const percentageBase=subtotalBasis?retentionSubtotal(totalPaid,entries):totalPaid;
 const amount=calculatedTotal??(Math.round(percentageBase*total+1e-8)/100+fixedEntryAmount(entries));
 const equivalent=entries.some(e=>e.mode==='fixed')?retentionEquivalentPercent(totalPaid,amount):total;
 const remainingAmount=Math.round(((paidAmount??totalPaid)-amount)*100)/100;
 const update=(index:number,entry:RetentionEntry)=>{
  if(disabled)return;
  const updated=entries.map((row,i)=>i===index?entry:row);
  const issue=validateMixedRetention(totalPaid,primary,updated,subtotalBasis||!contractBase);
  if(issue){setError(issue);return;}
  setError('');onEntries(updated);
 };
 return <section className="ft-retention-additional space-y-2" aria-label="Retenções adicionais">
  <p className="text-xs text-slate-600">Cada desconto pode ser percentual ou valor fixo. Percentuais incidem sobre {subtotalBasis?'o subtotal após os descontos fixos':contractBase?'o valor do contrato':'o total pago original'}. Use o coeficiente para multiplicar a alíquota (por exemplo, períodos de fruição).</p>
  {entries.map((entry,index)=>{
   const fixed=entry.mode==='fixed';
   const rowAmount=fixed?(entry.fixedAmount??0):Math.round(percentageBase*retentionEntryPercent(entry)+1e-8)/100;
   const rowPct=fixed?retentionEquivalentPercent(subtotalBasis?Math.max(0,Math.round((totalPaid-fixedEntryAmount(entries.slice(0,index)))*100)/100):totalPaid,rowAmount):retentionEntryPercent(entry);
   return <div key={entry.id} className="space-y-2 rounded border border-slate-200 bg-white p-3">
    <div className="flex flex-wrap items-center gap-2"><strong className="text-xs">Desconto {index+2}</strong>
    <input aria-label={`Descrição da retenção ${index+2}`} data-collab-field={`distrato.retentionEntries.${entry.id}.label`} value={entry.label} disabled={disabled} onChange={e=>update(index,{...entry,label:e.target.value})} placeholder="Motivo da retenção" className="min-w-0 flex-1 rounded border px-2 py-1 text-xs"/>
    <button type="button" disabled={disabled} aria-label={`Remover retenção ${index+2}`} onClick={()=>{setError('');onEntries(entries.filter(item=>item.id!==entry.id));}} className="rounded border border-rose-200 px-2 py-1 text-xs font-bold text-rose-700">Remover</button></div>
    <div className="grid grid-cols-2 gap-2 min-w-0 lg:grid-cols-4 [&>*]:min-w-0">
     <label className="text-xs">Modalidade<select aria-label={`Modalidade do desconto ${index+2}`} disabled={disabled} value={fixed?'fixed':'percentage'} onChange={e=>{if(e.target.value==='fixed')update(index,{...entry,mode:'fixed',fixedAmount:rowAmount});else if(rowPct!==null)update(index,{id:entry.id,label:entry.label,mode:'percentage',percentage:rowPct,coefficient:1});else setError('Informe a base da retenção antes de converter para percentual.');}} className="block w-full min-w-0 max-w-full rounded border p-2"><option value="percentage">Percentual</option><option value="fixed">Valor fixo (R$)</option></select></label>
     <div className="text-xs min-w-0">Percentual<div className="min-w-0">{fixed?<output>{rowPct===null?'Sem base':rowPct.toLocaleString('pt-BR',{maximumFractionDigits:6})+'%'}</output>:<RetentionPercentageInput value={entry.percentage} fieldKey={`distrato.retentionEntries.${entry.id}.percentage`} label={`Porcentagem da retenção ${index+2}`} disabled={disabled} onChange={percentage=>update(index,{...entry,percentage})}/>}</div></div>
     <label className="text-xs">Coeficiente{fixed?<output className="block">—</output>:<input aria-label={`Coeficiente da retenção ${index+2}`} type="number" min={1} step={1} value={entry.coefficient??1} disabled={disabled} onChange={e=>{const coefficient=Number(e.target.value);if(Number.isSafeInteger(coefficient)&&coefficient>=1)update(index,{...entry,coefficient});else setError('Informe um coeficiente inteiro positivo.');}} className="block w-full min-w-0 max-w-full rounded border p-2"/>}</label>
     <label className="text-xs">Valor (R$){fixed?<CurrencyInput aria-label={`Valor fixo do desconto ${index+2}`} type="number" min="0" step="0.01" disabled={disabled} value={entry.fixedAmount??0} onChange={e=>update(index,{...entry,fixedAmount:Math.round(Math.max(0,Number(e.target.value)||0)*100)/100})} className="block w-full min-w-0 max-w-full rounded border p-2"/>:<output className="block font-semibold">{money(rowAmount)}</output>}</label>
    </div>
   </div>;
  })}
  {error&&<p role="alert" className="text-xs font-semibold text-rose-600">{error}</p>}
  <div className="flex flex-wrap gap-2">
   <button type="button" disabled={disabled} onClick={()=>onEntries([...entries,{id:crypto.randomUUID(),label:'',percentage:0,mode:'percentage',coefficient:1}])} data-retention-tone="percentage" className="rounded border px-3 py-1.5 text-xs font-bold disabled:opacity-60">+ Adicionar percentual de retenção</button>
   <button type="button" disabled={disabled} onClick={()=>onEntries([...entries,{id:crypto.randomUUID(),label:'',percentage:0,mode:'fixed',fixedAmount:0}])} data-retention-tone="deduction" className="rounded border px-3 py-1.5 text-xs font-bold disabled:opacity-60">+ Adicionar desconto em reais</button>
  </div>
  <p className="text-xs font-bold text-slate-800 leading-relaxed"><span data-retention-tone="percentage" className="ft-retention-result-value">{contractBase?'Retenção contratual total':'Retenção total'}: {equivalent===null?'Sem base':formatRetentionPercentage(equivalent)+'%'}</span> — <span data-retention-tone="deduction" className="ft-retention-result-value">{money(amount)}</span></p>
  <p className="text-xs font-semibold leading-relaxed"><span data-retention-tone={remainingAmount<0?'deduction':'balance'} className="ft-retention-result-value">{contractBase?'Saldo após retenção contratual (antes da fruição e demais débitos)':'Base após retenções (antes de outros débitos)'}: {money(remainingAmount)}</span></p>
 </section>;
}
