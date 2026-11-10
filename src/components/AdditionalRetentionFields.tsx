import React from 'react';
import type {RetentionEntry} from '../utils/retentionBreakdown';
import {totalRetentionPercent} from '../utils/retentionBreakdown';
import {RetentionPercentageInput,formatRetentionPercentage} from './RetentionPercentageInput';

type Props={primary:number;entries:RetentionEntry[];onEntries:(rows:RetentionEntry[])=>void;totalPaid:number;disabled?:boolean};
const money=(value:number)=>value.toLocaleString('pt-BR',{style:'currency',currency:'BRL'});
/** Campos compartilhados por todas as categorias, edição e cadastro.
 * Cada percentual incide sobre a mesma base original, nunca sucessivamente.
 */
export function AdditionalRetentionFields({primary,entries,onEntries,totalPaid,disabled=false}:Props){
 const total=totalRetentionPercent(primary,entries);
 const update=(index:number,entry:RetentionEntry)=>{
  const updated=entries.map((row,i)=>i===index?entry:row);
  if(Number.isFinite(totalRetentionPercent(primary,updated)))onEntries(updated);
 };
 return <section className="space-y-2" aria-label="Retenções adicionais">
  <p className="text-xs text-slate-600">Todos os percentuais incidem sobre o valor pago original. A soma máxima é 100%, sem descontos sucessivos.</p>
  {entries.map((entry,index)=><div key={entry.id} className="flex flex-wrap items-center gap-2 rounded border border-slate-200 bg-white p-2">
   <input aria-label={`Descrição da retenção ${index+2}`} data-collab-field={`distrato.retentionEntries.${entry.id}.label`}
    value={entry.label} disabled={disabled} onChange={e=>update(index,{...entry,label:e.target.value})}
    placeholder="Motivo da retenção" className="min-w-36 flex-1 rounded border border-slate-300 px-2 py-1 text-xs text-slate-900"/>
   <RetentionPercentageInput value={entry.percentage} fieldKey={`distrato.retentionEntries.${entry.id}.percentage`} label={`Porcentagem da retenção ${index+2}`} disabled={disabled} onChange={percentage=>{if(!disabled)update(index,{...entry,percentage});}}/>
   <span className="text-xs font-semibold text-amber-800">{money(Math.round(totalPaid*entry.percentage)/100)}</span>
   <button type="button" disabled={disabled} aria-label={`Remover retenção ${index+2}`} onClick={()=>onEntries(entries.filter(item=>item.id!==entry.id))}
    className="rounded border border-rose-200 px-2 py-1 text-xs font-bold text-rose-700">Remover</button>
  </div>)}
  <button type="button" disabled={disabled} onClick={()=>onEntries([...entries,{id:crypto.randomUUID(),label:'',percentage:0}])}
   className="rounded border border-indigo-300 bg-indigo-50 px-3 py-1.5 text-xs font-bold text-indigo-800">+ Adicionar percentual de retenção</button>
  <p className="text-xs font-bold text-slate-800">Retenção total: {formatRetentionPercentage(Number.isFinite(total)?total:0)}% — {money(Math.round(totalPaid*(Number.isFinite(total)?total:0))/100)}</p>
  <p className="text-xs font-semibold text-emerald-800">Base após retenções (antes de outros débitos): {money(Math.round(totalPaid*100-Math.round(totalPaid*(Number.isFinite(total)?total:0)))/100)}</p>
 </section>;
}
