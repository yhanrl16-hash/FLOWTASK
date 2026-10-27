import React from 'react';
import {LoteamentoSelect} from './LoteamentoSelect';
type Field={key:string;label:string;numeric?:boolean};
type Props={fields:Field[];values:Record<string,string>;selectedLoteamento?:string;onChange:(key:string,value:string)=>void};
const longFields=new Set(['PGTO_NOMEFORNECEDOR','taskName','clientName','loteamento','companySpe','currentAssignee']);
const shortFields=new Set(['clientId','enterprise','quadra','lote','PGTO_NUMNF']);
export function CommentManualFields({fields,values,selectedLoteamento='',onChange}:Props){
 const input='mt-1 block min-w-0 w-full rounded border border-slate-300 bg-white px-2 py-1.5 text-sm font-normal text-slate-900';
 return <div className="grid grid-cols-1 items-start gap-x-3 gap-y-2 sm:grid-cols-6 lg:grid-cols-12">
  {fields.map(field=>{
   const width=field.key==='notes'?'sm:col-span-6 lg:col-span-12':longFields.has(field.key)?'sm:col-span-6 lg:col-span-6':shortFields.has(field.key)?'sm:col-span-2 lg:col-span-2':'sm:col-span-3 lg:col-span-3';
   if(field.key==='loteamento')return <div key={field.key} className={`min-w-0 text-xs font-medium ${width}`}>
    <span>{field.label}</span>
    <LoteamentoSelect value={values[field.key]||selectedLoteamento} onChange={value=>onChange(field.key,value)} ariaLabel="Loteamento do comentário" className={input}/>
   </div>;
   const multiline=longFields.has(field.key)||field.key==='notes';
   return <label key={field.key} className={`min-w-0 text-xs font-medium ${width}`}>{field.label}
    {multiline?<textarea aria-label={field.label} rows={1} value={values[field.key]||''} onChange={event=>onChange(field.key,event.target.value)} placeholder="Digite aqui" style={{fieldSizing:'content'}} className={input+' min-h-9 resize-y whitespace-pre-wrap break-words'}/>:<input aria-label={field.label} className={input} inputMode={field.numeric?'decimal':undefined} value={values[field.key]||''} onChange={event=>onChange(field.key,event.target.value)} placeholder={field.numeric?'Ex.: 1.250,00':'Digite aqui'}/>}
   </label>;
  })}
 </div>;
}
