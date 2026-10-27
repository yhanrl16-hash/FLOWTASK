import React from 'react';
import {DEFAULT_FILTER_PATTERNS,type AdvancedFilterPattern} from '../utils/advancedFilter';
import {SearchableSelect} from './SearchableSelect';
export function AdvancedFilterSettings({patterns,onChange,disabled}:{patterns:AdvancedFilterPattern[];onChange:(patterns:AdvancedFilterPattern[])=>void;disabled:boolean}){
 const update=(id:string,patch:Partial<AdvancedFilterPattern>)=>onChange(patterns.map(p=>p.id===id?{...p,...patch}:p));
 return <section aria-label="Padrões de filtro avançado" className="space-y-3 rounded-xl border bg-white p-4"><h2 className="font-bold">Padrões de consulta — filtro avançado</h2><p className="text-xs">Use [CAMPO] e [VALOR] para cada cláusula. Os padrões são salvos neste navegador junto com as configurações.</p>
  {patterns.map(p=><div key={p.id} className="grid gap-2 rounded border p-3 sm:grid-cols-2">
   <label className="text-xs">Nome do padrão<input disabled={disabled} value={p.name} onChange={e=>update(p.id,{name:e.target.value})} className="mt-1 w-full rounded border p-2"/></label>
   <label className="text-xs">Campo<input disabled={disabled} value={p.field} onChange={e=>update(p.id,{field:e.target.value})} className="mt-1 w-full rounded border p-2"/></label>
   <label className="text-xs sm:col-span-2">Modelo de cláusula<input disabled={disabled} value={p.clause} onChange={e=>update(p.id,{clause:e.target.value})} className="mt-1 w-full rounded border p-2 font-mono"/></label>
   <label className="text-xs">Ligação<SearchableSelect disabled={disabled} value={p.joiner} onChange={e=>update(p.id,{joiner:e.target.value as 'OR'|'AND'})} className="mt-1 w-full rounded border p-2"><option>OR</option><option>AND</option></SearchableSelect></label>
   <label className="text-xs">Tipo dos valores<SearchableSelect disabled={disabled} value={p.valueType} onChange={e=>update(p.id,{valueType:e.target.value as 'number'|'text'})} className="mt-1 w-full rounded border p-2"><option value="number">Números</option><option value="text">Texto entre aspas</option></SearchableSelect></label>
   <button type="button" disabled={disabled} onClick={()=>onChange(patterns.filter(row=>row.id!==p.id))} className="text-left text-xs text-red-700">Remover padrão</button>
  </div>)}
  <button type="button" disabled={disabled} onClick={()=>onChange([...patterns,{...DEFAULT_FILTER_PATTERNS[0],id:crypto.randomUUID(),name:'Novo padrão'}])} className="rounded border px-3 py-2 text-sm">Adicionar padrão de filtro</button>
 </section>;
}
