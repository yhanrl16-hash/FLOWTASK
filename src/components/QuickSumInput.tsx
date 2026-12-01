import React,{useState} from 'react';
import {CurrencyInput} from './CurrencyInput';
import {Calculator} from 'lucide-react';
import {sumEnteredValues} from '../utils/sumEnteredValues';

/** Each trigger is associated with its own monetary input. Enter applies the result to that input. */
export function QuickSumInput({children}:{children:React.ReactElement<React.InputHTMLAttributes<HTMLInputElement>>}){
 const [open,setOpen]=useState(false);
 const [expression,setExpression]=useState('');
 const [error,setError]=useState('');
 const apply=()=>{
  if(children.props.disabled||children.props.readOnly)return;
  try{
   const result=sumEnteredValues(expression);
   const {min,max}=children.props;
   if((min!==undefined&&result<Number(min))||(max!==undefined&&result>Number(max)))
    throw Error('Resultado fora do limite permitido para este campo.');
   if(children.props.onChange){
    children.props.onChange({target:{value:String(result)},currentTarget:{value:String(result)}} as React.ChangeEvent<HTMLInputElement>);
   }
   setOpen(false);setExpression('');setError('');
  }catch(e){setError(e instanceof Error?e.message:'Confira a operação.');}
 };
 return <span className="relative flex min-w-0 items-center gap-1">
  <span className="min-w-0 flex-1"><CurrencyInput {...children.props}/></span>
  <button type="button" aria-label="Abrir calculadora para este campo" title="Calcular valor deste campo" disabled={children.props.disabled||children.props.readOnly} onClick={()=>{setOpen(v=>!v);setError('');}} className="shrink-0 rounded border border-indigo-200 bg-white p-2 text-indigo-700 hover:bg-indigo-50 disabled:opacity-50"><Calculator size={15}/></button>
  {open&&<span className="absolute right-0 top-full z-[90] mt-1 w-64 space-y-2 rounded-lg border border-indigo-300 bg-white p-3 shadow-xl">
   <span className="block text-xs font-bold text-slate-800">Calcular valor<input aria-label="Expressão matemática" autoFocus type="text" value={expression} onChange={e=>setExpression(e.target.value)} onKeyDown={e=>{if(e.key==='Enter'){e.preventDefault();e.stopPropagation();apply();}if(e.key==='Escape'){e.preventDefault();setOpen(false);}}} placeholder="(100,50 + 25) * 2^2" className="mt-1 w-full rounded border border-slate-300 p-2 text-sm"/></span>
   <span className="block text-[11px] text-slate-500">Use +, −, ×, ÷, ^, %, √ ou parênteses. Enter insere o resultado.</span>
   {error&&<span role="alert" className="block text-xs text-rose-700">{error}</span>}
   <span className="flex gap-2"><button type="button" onClick={apply} className="rounded bg-indigo-700 px-3 py-1.5 text-xs font-bold text-white">Inserir</button><button type="button" onClick={()=>setOpen(false)} className="rounded border px-3 py-1.5 text-xs">Cancelar</button></span>
  </span>}
 </span>;
}
