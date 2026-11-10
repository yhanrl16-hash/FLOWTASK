import React,{useState} from 'react';

export const formatRetentionPercentage=(value:number)=>value.toLocaleString('pt-BR',{minimumFractionDigits:2,maximumFractionDigits:6});
/** Aceita vírgula ou ponto decimal; mantém o intervalo contratual de 0 a 100. */
export function parseRetentionPercentage(text:string):number|null{
 const value=text.trim().replace(/%$/,'').trim();
 if(!/^\d{0,3}(?:[.,]\d{0,3})?$/.test(value))return null;
 const number=Number(value.replace(',','.'));
 return Number.isFinite(number)?Math.min(100,Math.max(0,number)):null;
}
export function RetentionPercentageInput({value,onChange,fieldKey='distrato.retentionPercentage',label='Porcentagem de retenção',disabled=false}:{value:number;onChange:(value:number)=>void;fieldKey?:string;label?:string;disabled?:boolean}){
 const [draft,setDraft]=useState<string|null>(null);
 return <label className="inline-flex items-center gap-1 rounded border border-indigo-200 bg-indigo-50 px-2 py-0.5 text-xs font-bold text-indigo-700">
  <input type="text" inputMode="decimal" aria-label={label} data-collab-field={fieldKey}
   value={draft??formatRetentionPercentage(value)} disabled={disabled}
   onChange={e=>{const next=e.target.value;const parsed=parseRetentionPercentage(next);if(parsed!==null){setDraft(next);onChange(parsed);}}}
   onBlur={()=>setDraft(null)}
   className="w-16 bg-transparent text-right outline-none focus:ring-2 focus:ring-indigo-500"/>
  <span aria-hidden="true">%</span>
 </label>;
}
