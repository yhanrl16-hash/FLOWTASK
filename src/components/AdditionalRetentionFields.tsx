import {CurrencyInput} from './CurrencyInput';
import React,{useState} from 'react';
import type {RetentionEntry} from '../utils/retentionBreakdown';
import {totalRetentionPercent,validateMixedRetention,retentionEquivalentPercent,retentionEntryPercent,retentionBreakdownAmounts,retentionEntryBasis} from '../utils/retentionBreakdown';
import {RetentionPercentageInput,formatRetentionPercentage} from './RetentionPercentageInput';
type Props={primary:number;entries:RetentionEntry[];onEntries:(rows:RetentionEntry[])=>void;totalPaid:number;disabled?:boolean;calculatedTotal?:number;contractBase?:boolean;paidAmount?:number};
const money=(value:number)=>value.toLocaleString('pt-BR',{style:'currency',currency:'BRL'});
export function AdditionalRetentionFields({primary,entries,onEntries,totalPaid,disabled=false,calculatedTotal,contractBase=false,paidAmount}:Props){
 const [error,setError]=useState('');
 const total=totalRetentionPercent(primary,entries);
 const breakdown=retentionBreakdownAmounts(totalPaid,primary,entries);
 const amount=calculatedTotal??breakdown.totalCents/100;
 const equivalent=entries.some(e=>e.mode==='fixed'||e.basis==='subtotal')?retentionEquivalentPercent(totalPaid,amount):total;
 const update=(index:number,entry:RetentionEntry)=>{
  if(disabled)return;
  const updated=entries.map((row,i)=>i===index?entry:row);
  const issue=validateMixedRetention(totalPaid,primary,updated);
  if(issue){setError(issue);return;}
  setError('');onEntries(updated);
 };
 return <section className="space-y-2" aria-label="Retenções adicionais">
  <p className="text-xs text-slate-600">Cada desconto pode ser percentual ou valor fixo. Selecione a incidência sobre {contractBase?'o valor do contrato':'o total pago original'} ou sobre o subtotal restante após os descontos anteriores. O valor fixo permanece inalterado. Use o coeficiente para multiplicar a alíquota (por exemplo, períodos de fruição).</p>
  {entries.map((entry,index)=>{
   const fixed=entry.mode==='fixed';
   const basis=retentionEntryBasis(entry),row=breakdown.rows[index];
   const rowAmount=row.amountCents/100;
   const rowPct=fixed?retentionEquivalentPercent(row.basisCents/100,rowAmount):retentionEntryPercent(entry);
   return <div key={entry.id} className="space-y-2 rounded border border-slate-200 bg-white p-3">
    <div className="flex flex-wrap items-center gap-2"><strong className="text-xs">Desconto {index+2}</strong>
    <input aria-label={`Descrição da retenção ${index+2}`} data-collab-field={`distrato.retentionEntries.${entry.id}.label`} value={entry.label} disabled={disabled} onChange={e=>update(index,{...entry,label:e.target.value})} placeholder="Motivo da retenção" className="min-w-0 flex-1 rounded border px-2 py-1 text-xs"/>
    <button type="button" disabled={disabled} aria-label={`Remover retenção ${index+2}`} onClick={()=>{setError('');onEntries(entries.filter(item=>item.id!==entry.id));}} className="rounded border border-rose-200 px-2 py-1 text-xs font-bold text-rose-700">Remover</button></div>
    <div className="grid grid-cols-2 gap-2 min-w-0"><label className="text-xs">Base de incidência<select aria-label={`Base de incidência do desconto ${index+2}`} className="block w-full rounded border p-2" disabled={disabled} value={basis} onChange={e=>update(index,{...entry,basis:e.target.value as RetentionEntry['basis']})}><option value="subtotal">Subtotal após descontos anteriores</option><option value="original">{contractBase?'Valor original do contrato':'Total pago original'}</option></select></label><div className="text-xs">Base utilizada<output className="block font-semibold">{money(row.basisCents/100)}</output></div></div>
    <div className="grid grid-cols-2 gap-2 min-w-0 lg:grid-cols-4 [&>*]:min-w-0">
     <label className="text-xs">Modalidade<select aria-label={`Modalidade do desconto ${index+2}`} disabled={disabled} value={fixed?'fixed':'percentage'} onChange={e=>{if(e.target.value==='fixed')update(index,{...entry,mode:'fixed',fixedAmount:rowAmount});else if(rowPct!==null)update(index,{id:entry.id,label:entry.label,mode:'percentage',percentage:rowPct,coefficient:1,basis});else setError('Informe a base da retenção antes de converter para percentual.');}} className="block w-full min-w-0 max-w-full rounded border p-2"><option value="percentage">Percentual</option><option value="fixed">Valor fixo (R$)</option></select></label>
     <div className="text-xs min-w-0">Percentual<div className="min-w-0">{fixed?<output>{rowPct===null?'Sem base':rowPct.toLocaleString('pt-BR',{maximumFractionDigits:6})+'%'}</output>:<RetentionPercentageInput value={entry.percentage} fieldKey={`distrato.retentionEntries.${entry.id}.percentage`} label={`Porcentagem da retenção ${index+2}`} disabled={disabled} onChange={percentage=>update(index,{...entry,percentage})}/>}</div></div>
     <label className="text-xs">Coeficiente{fixed?<output className="block">—</output>:<input aria-label={`Coeficiente da retenção ${index+2}`} type="number" min={1} step={1} value={entry.coefficient??1} disabled={disabled} onChange={e=>{const coefficient=Number(e.target.value);if(Number.isSafeInteger(coefficient)&&coefficient>=1)update(index,{...entry,coefficient});else setError('Informe um coeficiente inteiro positivo.');}} className="block w-full min-w-0 max-w-full rounded border p-2"/>}</label>
     <label className="text-xs">Valor (R$){fixed?<CurrencyInput aria-label={`Valor fixo do desconto ${index+2}`} type="number" min="0" step="0.01" disabled={disabled} value={entry.fixedAmount??0} onChange={e=>update(index,{...entry,fixedAmount:Math.round(Math.max(0,Number(e.target.value)||0)*100)/100})} className="block w-full min-w-0 max-w-full rounded border p-2"/>:<output className="block font-semibold">{money(rowAmount)}</output>}</label>
    </div>
   </div>;
  })}
  {error&&<p role="alert" className="text-xs font-semibold text-rose-600">{error}</p>}
  <div className="flex flex-wrap gap-2">
   <button type="button" disabled={disabled} onClick={()=>onEntries([...entries,{id:crypto.randomUUID(),label:'',percentage:0,mode:'percentage',coefficient:1,basis:'subtotal'}])} className="rounded border border-indigo-300 bg-indigo-50 px-3 py-1.5 text-xs font-bold text-indigo-800">+ Adicionar percentual de retenção</button>
   <button type="button" disabled={disabled} onClick={()=>onEntries([...entries,{id:crypto.randomUUID(),label:'',percentage:0,mode:'fixed',fixedAmount:0,basis:'subtotal'}])} className="rounded border border-indigo-300 bg-indigo-50 px-3 py-1.5 text-xs font-bold text-indigo-800">+ Adicionar desconto em reais</button>
  </div>
  <p className="text-xs font-bold text-slate-800">{contractBase?'Retenção contratual total':'Retenção total'}: {equivalent===null?'Sem base':formatRetentionPercentage(equivalent)+'%'} — {money(amount)}</p>
  <p className="text-xs font-semibold text-emerald-800">{contractBase?'Saldo após retenção contratual (antes da fruição e demais débitos)':'Base após retenções (antes de outros débitos)'}: {money(Math.round(((paidAmount??totalPaid)-amount)*100)/100)}</p>
 </section>;
}
