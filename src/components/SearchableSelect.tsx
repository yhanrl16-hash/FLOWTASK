import React,{Children,Fragment,cloneElement,forwardRef,isValidElement,useEffect,useId,useRef,useState} from 'react';
import {Search,X} from 'lucide-react';

export const selectSearchKey=(value:string)=>value.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLocaleLowerCase('pt-BR').replace(/\s+/g,' ').trim();
function optionText(node:React.ReactNode):string{
 if(typeof node==='string'||typeof node==='number')return String(node);
 if(isValidElement<{children?:React.ReactNode}>(node))return optionText(node.props.children);
 return Children.toArray(node).map(optionText).join(' ');
}
/** Keep the selected value visible so filtering cannot implicitly select a different option. */
export function filterSelectChildren(children:React.ReactNode,query:string,value:unknown):{children:React.ReactNode;matches:number}{
 const terms=selectSearchKey(query).split(' ').filter(Boolean);
 const selected=new Set((Array.isArray(value)?value:[value]).filter(v=>v!==undefined&&v!==null).map(String));
 let matches=0;
 const visit=(nodes:React.ReactNode,groupDisabled=false):React.ReactNode=>Children.toArray(nodes).flatMap((node):React.ReactNode[]=>{
  if(!isValidElement<{children?:React.ReactNode;value?:string|number;label?:string;disabled?:boolean}>(node))return [];
  if(node.type===Fragment||node.type==='optgroup'){
   const filtered=visit(node.props.children,groupDisabled||Boolean(node.props.disabled));return Children.count(filtered)?[cloneElement(node,{},filtered)]:[];
  }
  if(node.type!=='option')return [node];
  const label=optionText(node.props.children),optionValue=String(node.props.value??label);
  const haystack=selectSearchKey(`${node.props.label||label} ${optionValue}`);
  const match=terms.every(term=>haystack.includes(term));
  if(match&&optionValue&&!node.props.disabled&&!groupDisabled)matches++;
  return !terms.length||match||selected.has(optionValue)||optionValue===''?[node]:[];
 });
 return {children:visit(children),matches};
}

type Props=React.SelectHTMLAttributes<HTMLSelectElement>&{'data-collab-field'?:string};
/** Native selection/validation/events with an optional search field; typing never commits a value. */
export const SearchableSelect=forwardRef<HTMLSelectElement,Props>(function SearchableSelect({children,onChange,value,defaultValue,className,disabled,...props},ref){
 const [open,setOpen]=useState(false),[query,setQuery]=useState('');
 const [uncontrolled,setUncontrolled]=useState(defaultValue);
 const nativeRef=useRef<HTMLSelectElement|null>(null),searchRef=useRef<HTMLInputElement|null>(null),searchId=useId();
 const label=String(props['aria-label']||props.name||'lista');
 const filtered=filterSelectChildren(children,open?query:'',value??uncontrolled);
 useEffect(()=>{if(open&&!disabled)searchRef.current?.focus();},[open,disabled]);
 const close=()=>{setOpen(false);setQuery('');nativeRef.current?.focus();};
 return <span className={`inline-grid min-w-0 max-w-full grid-cols-[minmax(0,1fr)_auto] items-center gap-x-1 gap-y-1 align-top ${className?.includes('w-full')?'w-full':''}`}>
  <select {...props} ref={node=>{nativeRef.current=node;if(typeof ref==='function')ref(node);else if(ref)ref.current=node;}} disabled={disabled} value={value} defaultValue={defaultValue} className={className} onChange={event=>{if(value===undefined)setUncontrolled(props.multiple?Array.from(event.target.selectedOptions,option=>option.value):event.target.value);onChange?.(event);setOpen(false);setQuery('');}}>{filtered.children}</select>
  <button type="button" disabled={disabled} aria-label={`Pesquisar opções: ${label}`} title="Pesquisar nesta lista" aria-expanded={open&&!disabled} aria-controls={searchId} onClick={event=>{event.preventDefault();event.stopPropagation();if(open)close();else{if(value===undefined&&nativeRef.current)setUncontrolled(props.multiple?Array.from(nativeRef.current.selectedOptions,option=>option.value):nativeRef.current.value);setOpen(true);}}} className="ft-select-search-button rounded border border-slate-500 bg-slate-800 p-1.5 text-slate-100 hover:bg-slate-700 focus-visible:outline-2 focus-visible:outline-blue-400 disabled:cursor-not-allowed disabled:opacity-40"><Search size={14} aria-hidden="true"/></button>
  {open&&!disabled&&<span id={searchId} className="ft-select-search-panel col-span-2 min-w-0 rounded border border-slate-500 bg-slate-800 p-2 text-slate-100">
   <span className="flex items-center gap-1">
    <input ref={searchRef} type="search" aria-label={`Filtrar opções: ${label}`} aria-describedby={searchId+'-status'} data-collab-field={props['data-collab-field']} autoComplete="off" value={query} placeholder="Digite parte do nome para pesquisar…" onChange={event=>setQuery(event.target.value)} onKeyDown={event=>{if(event.key==='Escape'){event.preventDefault();event.stopPropagation();close();}else if(event.key==='Enter'||event.key==='ArrowDown'){event.preventDefault();event.stopPropagation();nativeRef.current?.focus();}}} className="min-w-0 flex-1 rounded border border-slate-500 bg-slate-900 px-2 py-1.5 text-sm font-normal text-white placeholder:text-slate-400"/>
    <button type="button" aria-label="Fechar pesquisa" onClick={event=>{event.preventDefault();event.stopPropagation();close();}} className="rounded p-1 text-slate-200 hover:bg-slate-700"><X size={14} aria-hidden="true"/></button>
   </span>
   <span id={searchId+'-status'} role="status" className="mt-1 block text-[11px] font-normal text-slate-200">{filtered.matches?`${filtered.matches} opção(ões) encontrada(s).`:'Nenhuma opção encontrada.'} Escolha na lista acima; a seleção atual é preservada.</span>
  </span>}
 </span>;
});
