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
 const groups=[{label:'Parcelas disponíveis',items:items.filter(row=>row.origin!=='lancamento')},{label:'IPTU, taxas, custas e demais valores lançados',items:items.filter(row=>row.origin==='lancamento')}];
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
 return <section className="ft-imported-amounts space-y-2 rounded border border-indigo-400/50 p-2 text-xs" aria-label="Valores importados do processo">
  <strong>Valores importados do processo</strong>
  <details className="rounded border p-2">
   <summary className="ft-imported-amounts-summary cursor-pointer font-semibold">{selection.rows.length?selection.rows.length+' selecionada(s) — '+money(selection.amountCents):items.length?'Selecione as parcelas ou lançamentos disponíveis':'Nenhum valor pendente disponível'}</summary>
   <div className="mt-2 space-y-1">
    <p className="text-[11px]">Escolha parcelas ou valores lançados. As origens são alternativas para não somar a mesma obrigação duas vezes.</p>
    <button type="button" className="rounded border px-2 py-1" onClick={()=>change([])}>Limpar seleção</button>
    <div className="ft-imported-amounts-groups">{groups.filter(group=>group.items.length).map(group=><section key={group.label} className="space-y-1 rounded border p-2">
     <div className="flex flex-wrap items-center justify-between gap-2"><strong>{group.label}</strong><button type="button" className="rounded border px-2 py-1" onClick={()=>change(group.items.map(row=>row.id))}>Selecionar todas desta origem</button></div>
     <div className="ft-imported-amounts-list" tabIndex={0} aria-label={group.label+' — role horizontalmente se necessário'}>
      {group.items.map(row=><label key={row.id} className="ft-imported-amounts-row cursor-pointer border-b border-slate-500/30 py-2">
       <input type="checkbox" checked={ids.includes(row.id)} onChange={e=>change(e.target.checked?[...ids.filter(id=>group.items.some(item=>item.id===id)),row.id]:ids.filter(id=>id!==row.id))}/>
       <span className="font-semibold">{row.purpose}</span><span>· {row.parcel} · {row.origin==='registro'?'registrado':row.origin==='previsao'?'previsto':'lançado'}</span><span>{row.date?row.date.split('-').reverse().join('/'):'Sem data'}</span><span>{row.reference?'Proc. '+row.reference:'Sem referência'}</span><span className="ft-imported-amount font-semibold tabular-nums">{money(row.amountCents)}</span>
      </label>)}
     </div>
    </section>)}</div>
   </div>
  </details>
  <div className="flex flex-wrap items-center justify-between gap-2" aria-live="polite"><span>{selection.rows.length} selecionada(s)</span><strong className="tabular-nums">Subtotal: {money(selection.amountCents)}</strong></div>
  {ids.length!==selection.rows.length&&<p role="alert">Há valores indisponíveis na seleção. Atualize ou limpe a seleção.</p>}
  {selection.rows.length>0&&<button type="button" onClick={()=>void apply()} className="rounded border px-2 py-1 font-bold">{onUse?'Atualizar subtotal':'Copiar subtotal'}</button>}
  <p className="text-[11px]">Subtotal dos valores marcados, sem registrar pagamento.</p>
  {notice&&<p role="status">{notice}</p>}
 </section>;
}
