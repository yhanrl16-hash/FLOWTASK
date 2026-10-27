import {SearchableSelect} from './SearchableSelect';
import React,{useState} from 'react';
import type {CommentSupplier} from '../utils/commentSuppliers';
type Props={value:string;options:CommentSupplier[];onChange:(name:string)=>void;onAdd:(supplier:CommentSupplier)=>void};
export function CommentSupplierSelect({value,options,onChange,onAdd}:Props){
 const [adding,setAdding]=useState(false),[name,setName]=useState(''),[uf,setUf]=useState(''),[code,setCode]=useState(''),[error,setError]=useState('');
 const inputClass='mt-1 block w-full rounded-lg border border-slate-300 bg-white p-2 text-sm font-normal text-slate-900';
 return <div className="min-w-0 space-y-2 text-xs font-semibold text-slate-700">
  <label className="block">Fornecedor / cheque nominal
   <SearchableSelect aria-label="Fornecedor / cheque nominal" required value={value||''} onChange={event=>onChange(event.target.value)} className={inputClass}>
    <option value="">Selecione um fornecedor</option>
    {value&&!options.some(item=>item.nome===value)&&<option value={value}>{value}</option>}
    {options.map(item=><option key={item.nome} value={item.nome}>{item.nome}{item.uf?` - ${item.uf}`:''}</option>)}
   </SearchableSelect>
  </label>
  <button type="button" aria-expanded={adding} onClick={()=>{setAdding(!adding);setError('');}} className="rounded border border-indigo-300 px-3 py-1.5 text-indigo-800 hover:bg-indigo-50">{adding?'Fechar cadastro':'Adicionar fornecedor'}</button>
  {adding&&<fieldset className="space-y-2 rounded-lg border border-indigo-200 bg-indigo-50 p-3">
   <legend className="px-1 font-bold">Novo fornecedor</legend>
   <label className="block">Nome do fornecedor<input aria-label="Nome do novo fornecedor" value={name} maxLength={160} onChange={event=>setName(event.target.value)} className={inputClass}/></label>
   <div className="grid grid-cols-2 gap-2">
    <label className="block">UF (opcional)<input aria-label="UF do novo fornecedor" value={uf} maxLength={2} onChange={event=>setUf(event.target.value.toUpperCase())} placeholder="TO" className={inputClass}/></label>
    <label className="block">Código (opcional)<input aria-label="Código do novo fornecedor" value={code} maxLength={40} onChange={event=>setCode(event.target.value)} className={inputClass}/></label>
   </div>
   <p className="font-normal text-slate-600">Salvo para seu usuário neste navegador. O código aparece apenas no título da prévia.</p>
   {error&&<p role="alert" className="text-red-700">{error}</p>}
   <button type="button" onClick={()=>{try{onAdd({nome:name,uf,codigo:code});setAdding(false);setName('');setUf('');setCode('');setError('');}catch(error){setError(error instanceof Error?error.message:String(error));}}} className="rounded bg-indigo-700 px-3 py-2 font-bold text-white">Salvar e selecionar fornecedor</button>
  </fieldset>}
 </div>;
}
