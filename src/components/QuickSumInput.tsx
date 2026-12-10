import React,{useEffect,useRef,useState} from 'react';
import {createPortal} from 'react-dom';
import {CurrencyInput} from './CurrencyInput';
import {Calculator} from 'lucide-react';
import {sumEnteredValues} from '../utils/sumEnteredValues';

/** Each trigger is associated with its own monetary input. Enter applies the result to that input. */
export function QuickSumInput({children}:{children:React.ReactElement<React.InputHTMLAttributes<HTMLInputElement>>}){
 const [open,setOpen]=useState(false);
 const [expression,setExpression]=useState('');
 const [error,setError]=useState('');
 const dialogRef=useRef<HTMLDialogElement>(null);
 const triggerRef=useRef<HTMLButtonElement>(null);
 const disabled=Boolean(children.props.disabled||children.props.readOnly);
 useEffect(()=>{if(disabled)setOpen(false);},[disabled]);
 useEffect(()=>{
  if(!open||disabled)return;
  const dialog=dialogRef.current;
  if(!dialog)return;
  const trigger=triggerRef.current;
  if(!dialog.open)dialog.showModal();
  dialog.querySelector<HTMLInputElement>('input')?.focus();
  return ()=>{if(dialog.open)dialog.close();if(trigger?.isConnected&&!trigger.disabled)trigger.focus({preventScroll:true});};
 },[open,disabled]);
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
  <button ref={triggerRef} type="button" aria-label="Abrir calculadora para este campo" aria-haspopup="dialog" aria-expanded={open&&!disabled} title="Calcular valor deste campo" disabled={children.props.disabled||children.props.readOnly} onClick={()=>{setOpen(v=>!v);setError('');}} className="shrink-0 rounded border border-indigo-200 bg-white p-2 text-indigo-700 hover:bg-indigo-50 disabled:opacity-50"><Calculator size={15}/></button>
  {open&&!disabled&&typeof document!=='undefined'&&createPortal(<dialog ref={dialogRef} className="ft-quick-sum-dialog" aria-label="Calcular valor" onCancel={e=>{e.preventDefault();setOpen(false);}} onClick={e=>e.stopPropagation()}>
   <div className="space-y-3">
   <span className="block text-sm font-bold">Calcular valor<input aria-label="Expressão matemática" type="text" value={expression} onChange={e=>setExpression(e.target.value)} onKeyDown={e=>{if(e.key==='Enter'){e.preventDefault();e.stopPropagation();apply();}if(e.key==='Escape'){e.preventDefault();e.stopPropagation();setOpen(false);}}} placeholder="(100,50 + 25) * 2^2" className="mt-2 w-full rounded border p-2 text-sm ft-quick-sum-expression"/></span>
   <span className="block text-xs ft-quick-sum-help">Use +, −, ×, ÷, ^, %, √ ou parênteses. Enter insere o resultado.</span>
   {error&&<span role="alert" className="block text-xs ft-quick-sum-error">{error}</span>}
   <span className="flex gap-2"><button type="button" onClick={apply} className="rounded px-4 py-2 text-sm font-bold ft-quick-sum-apply">Inserir</button><button type="button" onClick={()=>setOpen(false)} className="rounded border px-4 py-2 text-sm ft-quick-sum-cancel">Cancelar</button></span>
   </div>
  </dialog>,document.body)}
 </span>;
}
