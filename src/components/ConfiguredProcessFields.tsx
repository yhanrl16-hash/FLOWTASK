import {SearchableSelect} from './SearchableSelect';
import {CpfCnpjInput} from './CpfCnpjInput';
import {rowField} from '../utils/fieldPresence';
import React, {useEffect,useState} from 'react';
import {catalogListId,loadFormCatalog,FORM_OPTION_FIELDS,getLoteamentoOptions,terminationReasonOptions} from '../services/formCatalog';
import type {ProcessCategory} from '../types';
import {NewBadge} from './NewBadge';
export function useFormCatalog(){const [catalog,setCatalog]=useState(loadFormCatalog);useEffect(()=>{const refresh=()=>setCatalog(loadFormCatalog());window.addEventListener('flowtask-catalog-changed',refresh);window.addEventListener('storage',refresh);return()=>{window.removeEventListener('flowtask-catalog-changed',refresh);window.removeEventListener('storage',refresh);};},[]);return catalog;}
export function ConfiguredDataLists(){const catalog=useFormCatalog();return <>{Object.keys(FORM_OPTION_FIELDS).map(key=><datalist id={catalogListId(key)} key={key}>{(key==='loteamento'?getLoteamentoOptions(catalog):catalog.options[key]||[]).map(option=><option key={option} value={option}/>)}</datalist>)}</>;}
/** Avoid applying document masks to PIX and OAB fields that accept other formats. */
export function isCpfCnpjCatalogField(label:string):boolean{
 return /\b(?:CPF|CNPJ)\b/i.test(label)&&!/\b(?:PIX|OAB|CHAVE)\b/i.test(label);
}
export function ConfiguredProcessFields({category,values,onChange}:{category:ProcessCategory;values:Record<string,string>;onChange:(v:Record<string,string>)=>void}){
  const catalog=useFormCatalog();const fields=catalog.fields.filter(f=>f.active&&(!f.categories.length||f.categories.includes(category)));
  if(!fields.length)return null;
  const input='mt-1 w-full rounded-lg border border-slate-300 bg-white p-2 text-sm';
  return <section className="rounded-xl border border-blue-200 bg-blue-50/30 p-4"><h3 className="mb-2 font-bold text-blue-900">Campos adicionais do processo<NewBadge feature="configurable-process-fields-v1" label="Campos adicionais configuráveis"/></h3><p className="mb-3 text-xs text-slate-600">Preenchimento opcional. Gerencie os campos em Configurar Cálculos e Textos → Cadastro e opções.</p><div className="grid grid-cols-1 gap-3 sm:grid-cols-2">{fields.map(field=>{const key='extra:'+field.id;const value=values[key]||'';return <label key={field.id} className="text-xs text-slate-700">{field.label}{field.kind==='select'?<SearchableSelect data-collab-field={rowField('custom',field.id,'value')} aria-label={field.label} value={value} onChange={e=>onChange({...values,[key]:e.target.value})} className={input}><option value="">Não informado</option>{value&&!field.options.includes(value)&&<option value={value}>{value} (valor salvo)</option>}{field.options.map(option=><option key={option} value={option}>{option}</option>)}</SearchableSelect>:field.kind==='text'&&isCpfCnpjCatalogField(field.label)?<CpfCnpjInput aria-label={field.label} value={value} onValueChange={formatted=>onChange({...values,[key]:formatted})} placeholder="CPF ou CNPJ" className={input}/>:<input data-collab-field={rowField('custom',field.id,'value')} aria-label={field.label} type={field.kind} step={field.kind==='number'?'any':undefined} value={value} onChange={e=>onChange({...values,[key]:e.target.value})} className={input}/>}</label>;})}</div></section>;
}

/** Seleção fechada: valores históricos continuam visíveis apenas no seu próprio processo. */
export function TerminationReasonSelect({value,onChange,disabled=false,required=false,className}:{value:string;onChange:(value:string)=>void;disabled?:boolean;required?:boolean;className?:string}){
 const catalog=useFormCatalog();const options=terminationReasonOptions(catalog);
 const legacy=Boolean(value&&!options.includes(value));
 return <div className="min-w-0"><SearchableSelect aria-label="Motivo do distrato" data-collab-field="terminationReason" value={value} disabled={disabled} required={required} onChange={e=>onChange(e.target.value)} className={className||'w-full rounded border border-slate-300 p-2 text-sm'}><option value="">Selecione o motivo do distrato</option>{legacy&&<option value={value}>{value} (valor salvo)</option>}{options.map(option=><option key={option} value={option}>{option}</option>)}</SearchableSelect>{!options.length&&<p className="mt-1 text-xs text-slate-500">Cadastre as opções em Configurações gerais → Cadastro e opções → Motivos de distrato.</p>}</div>;
}
