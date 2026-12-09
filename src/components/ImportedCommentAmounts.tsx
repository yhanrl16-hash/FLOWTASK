import React,{useState} from 'react';
import type {ProcessTask} from '../types';
import {importedCommentAmounts,summarizeImportedCommentSelection,type ImportedCommentAmount,type ImportedCommentSelection} from '../utils/importedCommentAmounts';
const money=(cents:number)=>(cents/100).toLocaleString('pt-BR',{style:'currency',currency:'BRL'});
export function ImportedCommentAmounts({task,onUse,selectedIds}:{task:ProcessTask;onUse?:(selection:ImportedCommentSelection)=>void;selectedIds?:readonly string[]}){
 const [localIds,setLocalIds]=useState<string[]>([]);
 const [notice,setNotice]=useState('');
 const ids=selectedIds??localIds;
 let items:ImportedCommentAmount[]=[];
 try{items=importedCommentAmounts(task);}catch{return <p role="alert" className="text-xs">Não foi possível consultar os valores financeiros. Confira a origem no processo.</p>;}
 const selection=summarizeImportedCommentSelection(items,ids);
 const change=(next:string[])=>{
  const summary=summarizeImportedCommentSelection(items,next);
  if(selectedIds===undefined)setLocalIds(summary.rows.map(row=>row.id));
  onUse?.(summary);
  setNotice('');
 };
 const apply=async()=>{
  if(!selection.rows.length)return;
  if(onUse){onUse(selection);setNotice('Subtotal atualizado no formulário.');return;}
  try{await navigator.clipboard.writeText(money(selection.amountCents));setNotice('Subtotal copiado.');}catch{setNotice('Não foi possível copiar automaticamente.');}
 };
 return <section className="space-y-2 rounded border border-indigo-400/50 p-2 text-xs" aria-label="Valores importados do processo">
  <strong>Valores importados do processo</strong>
  <details className="rounded border p-2">
   <summary className="cursor-pointer font-semibold">{selection.rows.length?selection.rows.length+' parcela(s) selecionada(s) — '+money(selection.amountCents):items.length?'Selecione as parcelas disponíveis':'Nenhum valor pendente disponível'}</summary>
   <div className="mt-2 space-y-1">
    {items.length>0&&<div className="flex flex-wrap gap-2">
     <button type="button" className="rounded border px-2 py-1" onClick={()=>change(items.map(row=>row.id))}>Selecionar todas</button>
     <button type="button" className="rounded border px-2 py-1" onClick={()=>change([])}>Limpar seleção</button>
    </div>}
    <div className="max-h-64 overflow-auto">
     {items.map(row=><label key={row.id} className="flex cursor-pointer items-start gap-2 border-b border-slate-500/30 py-2">
      <input type="checkbox" checked={ids.includes(row.id)} onChange={e=>change(e.target.checked?[...ids,row.id]:ids.filter(id=>id!==row.id))}/>
      <span className="min-w-0 flex-1"><span className="block font-semibold break-words">{row.purpose} — {money(row.amountCents)}</span><span className="block">Parcela {row.parcel} · {row.origin==='registro'?'registrado':'previsto'}</span><span className="block break-words">{row.date?'Data prevista: '+row.date.split('-').reverse().join('/'):'Sem data prevista'}{row.reference?' · Proc. '+row.reference:''}</span></span>
     </label>)}
    </div>
   </div>
  </details>
  <div className="flex flex-wrap items-center justify-between gap-2" aria-live="polite"><span>{selection.rows.length} selecionada(s)</span><strong className="tabular-nums">Subtotal: {money(selection.amountCents)}</strong></div>
  {ids.length!==selection.rows.length&&<p role="alert">Há parcelas indisponíveis na seleção. Atualize ou limpe a seleção.</p>}
  {selection.rows.length>0&&<button type="button" onClick={()=>void apply()} className="rounded border px-2 py-1 font-bold">{onUse?'Atualizar subtotal':'Copiar subtotal'}</button>}
  <p className="text-[11px]">Soma somente as parcelas marcadas. A seleção não registra quitação nem cria pagamento.</p>
  {notice&&<p role="status">{notice}</p>}
 </section>;
}
