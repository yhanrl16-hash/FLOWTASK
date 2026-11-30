import React,{useState,useEffect,useRef} from 'react';
import {normalizeCurrencyDraft,currencyDraftNumber,formatCurrencyInput} from '../utils/currencyInput';
/** Controlled monetary inputs preserve numeric callbacks; prefix is never persisted. */
export function CurrencyInput({value,defaultValue,onChange,onFocus,onBlur,type:_,inputMode:__,step:___,min,max,className,style,...props}:React.InputHTMLAttributes<HTMLInputElement>){
 const [draft,setDraft]=useState(()=>formatCurrencyInput(value??defaultValue));
 const [focused,setFocused]=useState(false);
 const emitted=useRef<string|null>(null);
 useEffect(()=>{
  if(value===undefined)return;
  const numeric=String(value);
  if(focused&&emitted.current!==null&&(numeric===emitted.current||(numeric!==''&&Number(numeric)===Number(emitted.current))))return;
  setDraft(formatCurrencyInput(value,!focused));
 },[value,focused]);
 return <span className="relative block min-w-0 w-full">
  <span aria-hidden="true" className="pointer-events-none absolute left-2 top-1/2 z-10 -translate-y-1/2 text-xs font-semibold" style={{color:'inherit'}}>R$</span>
  <input {...props} type="text" inputMode="decimal" value={draft} className={className} style={{...style,paddingLeft:'2.25rem'}} onFocus={e=>{
   setFocused(true);emitted.current=null;
   const next=formatCurrencyInput(value??defaultValue??currencyDraftNumber(normalizeCurrencyDraft(draft)??''),false);
   setDraft(next);if(Number(currencyDraftNumber(next))===0)e.currentTarget.select();
   onFocus?.(e);
  }} onChange={e=>{
   const next=normalizeCurrencyDraft(e.target.value);
   if(next===null)return;
   const numeric=currencyDraftNumber(next);
   emitted.current=numeric;setDraft(next);
   const n=Number(numeric);
   e.currentTarget.setCustomValidity(numeric!==''&&((min!==undefined&&n<Number(min))||(max!==undefined&&n>Number(max)))?'Valor fora do limite permitido.':'');
   const target={value:numeric} as HTMLInputElement;
   onChange?.({...e,target,currentTarget:target});
  }} onBlur={e=>{
   setFocused(false);emitted.current=null;
   const next=normalizeCurrencyDraft(draft)??'';
   const target={value:currencyDraftNumber(next)} as HTMLInputElement;
   onBlur?.({...e,target,currentTarget:target});
   setDraft(formatCurrencyInput(value!==undefined?value:target.value));
  }}/>
 </span>;
}
