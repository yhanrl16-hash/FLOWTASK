import React,{useRef,useState} from 'react';
import {Calculator} from 'lucide-react';
import {useSessionDraftState} from '../hooks/useSessionDraftState';
import {addRecentMoneyValue,calculateMoneyExpression} from '../utils/moneyFieldTools';
import {parseBRL} from '../utils/commentInstallments';

type Props={
 label:string;value:string;onChange:(next:string)=>void;
 userId:string;scope:string;fieldKey:string;
 placeholder?:string;onBlur?:()=>void;onEnter?:()=>void;
 className?:string;
};

/** Histórico de rascunho (até 3), por usuário/processo/campo, sem gerar lançamentos financeiros. */
export function MoneyHistoryInput({label,value,onChange,userId,scope,fieldKey,placeholder,onBlur,onEnter,className}:Props){
 const [saved,setSaved]=useSessionDraftState<string[]>(userId,scope,'money-history:'+fieldKey,[]);
 const history=Array.isArray(saved)?saved.slice(0,3):[];
 const [isOpen,setIsOpen]=useState(false);
 const [expression,setExpression]=useState('');
 const [error,setError]=useState('');
 const remembered=useRef(value);
 const latestComplete=useRef(value);
 const remember=(raw:string)=>{if(raw.trim()&&parseBRL(raw)!==null)setSaved(prev=>addRecentMoneyValue(Array.isArray(prev)?prev:[],raw));};
 const change=(next:string)=>{
  // Reter o maior valor já digitado nesta edição, mesmo se a célula for apagada
  // com Backspace sem que o usuário tenha saído do campo.
  if(next.trim()&&parseBRL(next)!==null&&next.trim().length>=latestComplete.current.trim().length){
   latestComplete.current=next;
  }
  if(!next.trim()){
   remember(latestComplete.current||remembered.current);
   latestComplete.current='';
  }
  onChange(next);
 };
 const finish=()=>{
  if(value.trim()){remember(value);remembered.current=value;latestComplete.current=value;}
  onBlur?.();
 };
 const calculate=()=>{
  try{const result=calculateMoneyExpression(expression);remembered.current=result;onChange(result);remember(result);setError('');setIsOpen(false);onEnter?.();}
  catch(e){setError(e instanceof Error?e.message:'Confira a operação.');}
 };
 return <div className="min-w-0 space-y-1" aria-label={'Histórico e calculadora: '+label}>
  <div className="flex items-stretch gap-1">
   <input aria-label={label} type="text" inputMode="decimal" value={value} placeholder={placeholder}
    className={className||'min-w-0 w-full flex-1 rounded-lg border border-slate-400 bg-white px-2 py-2 text-sm text-slate-900'}
    onFocus={()=>{remembered.current=value;latestComplete.current=value;}}
    onChange={event=>change(event.target.value)}
    onBlur={finish}
    onKeyDown={event=>{if(event.key==='Enter'){event.preventDefault();event.currentTarget.blur();onEnter?.();}}}/>
   <button type="button" aria-label={'Abrir calculadora de '+label} title={'Calcular '+label}
    aria-expanded={isOpen} onClick={()=>{setIsOpen(prev=>!prev);setError('');setExpression(value.trim()||'');}}
    className="rounded-lg border border-cyan-500/60 bg-cyan-900/70 px-2 text-cyan-50 hover:bg-cyan-800">
    <Calculator size={18} aria-hidden="true"/>
   </button>
  </div>
  {history.length>0&&<div aria-label={'Últimos valores de '+label} className="flex flex-wrap items-center gap-1 text-[11px]">
   <span className="text-slate-500">Últimos 3:</span>
   {history.map(old=><button key={old} type="button" title={'Restaurar R$ '+old}
    aria-label={'Restaurar '+label+': R$ '+old} onClick={()=>{onChange(old);remembered.current=old;}}
    className="rounded border border-cyan-500/40 bg-cyan-900/25 px-2 py-0.5 text-cyan-200 hover:bg-cyan-800/60">R$ {old}</button>)}
  </div>}
  {isOpen&&<div className="rounded-lg border border-cyan-500/40 bg-slate-900/90 p-2 text-xs">
   <label className="block font-semibold text-cyan-100">Calculadora de {label}
    <input aria-label={'Operação de '+label} value={expression} autoFocus
     onChange={event=>setExpression(event.target.value)} onKeyDown={event=>{if(event.key==='Enter'){event.preventDefault();calculate();}}}
     placeholder="Ex.: 100,50 + 20 / 2" className="mt-1 w-full rounded border border-slate-500 bg-slate-800 p-2 text-white"/>
   </label>
   {error&&<p role="alert" className="mt-1 text-rose-300">{error}</p>}
   <div className="mt-2 flex gap-2">
    <button type="button" onClick={calculate} className="rounded bg-emerald-700 px-3 py-1.5 font-bold text-white">Aplicar resultado</button>
    <button type="button" onClick={()=>setIsOpen(false)} className="rounded border border-slate-500 px-3 py-1.5 text-white">Fechar</button>
   </div>
  </div>}
 </div>;
}
