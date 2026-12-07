import React,{useMemo,useState} from 'react';
import {Search,ListFilter} from 'lucide-react';
import type {ProcessTask} from '../types';
import {indexPaymentReferences,filterPaymentReferences,paymentReferenceOccurrences,buildUauPaymentFilter} from '../utils/paymentReferenceFilter';

export function PaymentReferenceFilter({value,tasks,baseReady,onChange,onOpenTask}:{value:string;tasks:ProcessTask[];baseReady?:boolean;onChange:(value:string)=>void;onOpenTask?:(task:ProcessTask)=>void}){
 const [open,setOpen]=useState(false),[query,setQuery]=useState(''),[mode,setMode]=useState<'exact'|'partial'>('exact'),[canceled,setCanceled]=useState(false),[scope,setScope]=useState<'all'|'entered'>('entered');
 const [copyFeedback,setCopyFeedback]=useState('');
 const generated=useMemo(()=>buildUauPaymentFilter(value),[value]);
 const copyFilter=async()=>{
  if(!generated.expression)return;
  try{await navigator.clipboard.writeText(generated.expression);setCopyFeedback('Filtro copiado.');}
  catch{setCopyFeedback('Selecione e copie o filtro manualmente.');}
 };
 const tokens=useMemo(()=>paymentReferenceOccurrences(value),[value]);
 const index=useMemo(()=>open?indexPaymentReferences(tasks):[],[open,tasks]);
 const search=scope==='entered'?(query.trim()?tokens.filter(t=>mode==='exact'?t.reference.toUpperCase()===query.trim().toUpperCase():t.reference.toUpperCase().includes(query.trim().toUpperCase())).map(t=>t.reference).join('; '):value):query;
 const hits=useMemo(()=>filterPaymentReferences(index,search,scope==='entered'?'exact':mode,canceled),[index,search,scope,mode,canceled]);
 const references=new Set(hits.map(h=>h.reference.toUpperCase()));
 const processCount=new Set(hits.map(h=>h.task.id)).size;
 const [selected,setSelected]=useState<string[]>([]);
 const available=tokens.map(t=>t.reference);
 const selection=selected.filter(s=>available.includes(s));
 const toggle=(ref:string)=>setSelected(old=>old.includes(ref)?old.filter(s=>s!==ref):[...old,ref]);
 const apply=()=>{
  if(!selection.length)return;
  if(!window.confirm('Substituir o campo pelos números selecionados? Os registros financeiros não serão alterados.'))return;
  onChange(available.filter(ref=>selection.includes(ref)).join(' E '));setSelected([]);
 };
 const field='w-full rounded border border-slate-500 bg-slate-950/80 p-2 text-xs text-white';
 return <section className="mt-3 space-y-2 border-t border-slate-500/50 pt-3" aria-label="Filtro avançado de processos de pagamento">
  <h4 className="flex items-center gap-2 text-xs font-bold"><ListFilter size={15}/> Filtro avançado UAU <span className="ml-auto">{generated.numbers.length} número(s)</span></h4>
  <textarea aria-label="Filtro avançado UAU gerado" readOnly rows={3} className={field+' resize-y font-mono'} value={generated.expression} placeholder="Informe os números de pagamento acima." onFocus={e=>e.currentTarget.select()}/>
  {generated.invalid.length>0&&<p role="alert" className="text-xs text-amber-400">Confira referências não numéricas: {generated.invalid.join(', ')}. Corrija o campo para gerar o filtro.</p>}
  <button type="button" disabled={!generated.expression} className="w-full rounded border border-sky-400 px-2 py-1.5 text-xs font-semibold disabled:opacity-40" onClick={()=>void copyFilter()}>Copiar filtro avançado</button>
  {copyFeedback&&<p role="status" className="text-xs">{copyFeedback}</p>}
  <button type="button" aria-expanded={open} className="flex w-full items-center gap-2 text-left text-xs font-bold" onClick={()=>{setOpen(v=>!v);setSelected([]);}}>Consulta de registros no Flowtask <span className="ml-auto">{open?'−':'+'}</span></button>
  {open&&<div className="space-y-2">
   <div className="flex flex-wrap gap-1">{tokens.map(t=><label key={t.reference} className="flex items-center gap-1 rounded border border-slate-500 px-2 py-1 text-xs"><input type="checkbox" checked={selection.includes(t.reference)} onChange={()=>toggle(t.reference)}/>{t.reference}{t.count>1&&<span className="text-amber-400" title="Repetido no campo">×{t.count}</span>}</label>)}</div>
   {!tokens.length&&<p className="text-xs">Nenhum número informado no campo.</p>}
   {tokens.some(t=>t.count>1)&&<p className="text-xs text-amber-400">Há números repetidos no texto. Confira antes de gerar os comentários.</p>}
   {!!tokens.length&&<div className="flex flex-wrap gap-2 text-xs"><button type="button" className="underline" onClick={()=>setSelected(available)}>Selecionar todos</button><button type="button" className="underline" onClick={()=>setSelected([])}>Limpar seleção</button><button type="button" className="rounded border px-2 py-1 disabled:opacity-40" disabled={!selection.length} onClick={apply}>Usar selecionados</button></div>}
   <label className="block text-xs">Consultar<select className={field} value={scope} onChange={e=>{setScope(e.target.value as 'all'|'entered');setQuery('');}}><option value="entered">Números inseridos</option><option value="all">Pesquisar na base disponível</option></select></label>
   <div className="grid grid-cols-2 gap-2"><label className="text-xs">Correspondência<select className={field} value={mode} onChange={e=>setMode(e.target.value as 'exact'|'partial')}><option value="exact">Exata</option><option value="partial">Parcial</option></select></label><label className="text-xs">Número<div className="flex items-center gap-1"><Search size={13}/><input className={field} value={query} onChange={e=>setQuery(e.target.value)} placeholder={scope==='entered'?'Filtrar inseridos':'Ex.: 6447'} aria-label="Número de pagamento para consulta"/></div></label></div>
   <label className="flex items-center gap-2 text-xs"><input type="checkbox" checked={canceled} onChange={e=>setCanceled(e.target.checked)}/> Incluir cancelados</label>
   {baseReady!==true&&<p className="text-xs text-amber-400">Consulta limitada à base disponível nesta sessão. Ausência de resultado não comprova inexistência do pagamento.</p>}
   <p className="text-xs font-semibold">{references.size} referência(s) · {processCount} processo(s) · {hits.length} registro(s)</p>
   <p className="text-[11px]">Um número pode aparecer em várias parcelas ou processos; isso não comprova duplicidade.</p>
   {hits.length>0?<div className="max-h-64 overflow-auto space-y-1">{hits.map((h,i)=><div key={h.task.id+':'+h.recordId+':'+h.reference+':'+i} className="rounded border border-slate-500/50 p-2 text-xs"><strong>PGTO {h.reference}</strong> · {h.status}<p>{h.task.processNumber} · {h.task.clientName||'Titular não informado'}</p><p>{h.task.enterprise} · {h.task.loteamento} · QD {h.task.quadra} LT {h.task.lote}</p><p>{h.source} · {h.date||'Data não informada'} · {h.amountCents===null?'Valor não informado':(h.amountCents/100).toLocaleString('pt-BR',{style:'currency',currency:'BRL'})}</p>{onOpenTask&&<button type="button" className="mt-1 underline" onClick={()=>onOpenTask(h.task)}>Abrir processo</button>}</div>)}</div>:<p className="text-xs">{search.trim()?'Nenhum registro correspondente na base consultada.':'Informe um número para pesquisar.'}</p>}
  </div>}
 </section>;
}
