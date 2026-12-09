import React,{useState} from 'react';
import type {ProcessTask} from '../types';
import {importedCommentAmounts,type ImportedCommentAmount} from '../utils/importedCommentAmounts';
const money=(cents:number)=>(cents/100).toLocaleString('pt-BR',{style:'currency',currency:'BRL'});
export function ImportedCommentAmounts({task,onUse}:{task:ProcessTask;onUse?:(amount:ImportedCommentAmount)=>void}){
 const [selected,setSelected]=useState('');
 const [notice,setNotice]=useState('');
 let items:ImportedCommentAmount[]=[];
 try{items=importedCommentAmounts(task);}catch{return <p role="alert" className="text-xs">Não foi possível consultar os valores financeiros. Confira a origem no processo.</p>;}
 const item=items.find(row=>row.id===selected);
 const apply=async()=>{
  if(!item)return;
  if(onUse){onUse(item);setNotice('Valor importado para o formulário. Confira os demais campos antes de salvar.');return;}
  try{await navigator.clipboard.writeText(money(item.amountCents));setNotice('Valor copiado.');}catch{setNotice('Não foi possível copiar automaticamente.');}
 };
 return <section className="space-y-1 rounded border border-indigo-400/50 p-2 text-xs" aria-label="Valores importados do processo">
  <label className="block font-bold">Valores importados do processo
   <select className="mt-1 block w-full min-w-0 rounded border p-2 bg-white text-slate-900" value={item?selected:''} onChange={e=>{setSelected(e.target.value);setNotice('');}}>
    <option value="">{items.length?'Selecione um valor disponível':'Nenhum valor pendente disponível'}</option>
    {items.map(row=><option key={row.id} value={row.id}>{row.purpose} — {money(row.amountCents)} · parcela {row.parcel} · {row.origin==='registro'?'registrado':'previsto'}</option>)}
   </select>
  </label>
  {item&&<div className="flex flex-wrap items-center gap-2"><strong>{item.purpose} · {money(item.amountCents)}</strong><span>{item.date?'Data prevista: '+item.date.split('-').reverse().join('/'):'Sem data prevista'}{item.reference?' · Proc. '+item.reference:''}</span><button type="button" onClick={()=>void apply()} className="rounded border px-2 py-1 font-bold">{onUse?'Utilizar valor':'Copiar valor'}</button></div>}
  <p className="text-[11px]">Valores previstos e registrados ainda não baixados. Não são somados entre si nem representam confirmação de pagamento.</p>
  {notice&&<p role="status">{notice}</p>}
 </section>;
}
