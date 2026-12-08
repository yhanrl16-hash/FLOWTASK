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

/** Search results are actionable, but never include disabled options or disabled groups. */
export function directSelectResults(children:React.ReactNode,query:string){
 const terms=selectSearchKey(query).split(' ').filter(Boolean);
 const results:{value:string;label:string;group:string}[]=[];
 const seen=new Set<string>();
 const visit=(nodes:React.ReactNode,disabled=false,group='')=>Children.forEach(nodes,node=>{
  if(!isValidElement<{children?:React.ReactNode;value?:string|number;label?:string;disabled?:boolean}>(node))return;
  if(node.type===Fragment||node.type==='optgroup'){visit(node.props.children,disabled||Boolean(node.props.disabled),node.type==='optgroup'?node.props.label||'':group);return;}
  if(node.type!=='option'||disabled||node.props.disabled)return;
  const label=node.props.label||optionText(node.props.children),value=String(node.props.value??optionText(node.props.children));
  if(seen.has(value)||!terms.every(term=>selectSearchKey(label+' '+value).includes(term)))return;
  seen.add(value);results.push({value,label,group});
 });
 visit(children);return results;
}

type Props=React.SelectHTMLAttributes<HTMLSelectElement>&{'data-collab-field'?:string};
/** Native selection/validation/events with an optional search field; typing never commits a value. */
export const SearchableSelect=forwardRef<HTMLSelectElement,Props>(function SearchableSelect({children,onChange,value,defaultValue,className,disabled,...props},ref){
 const [open,setOpen]=useState(false),[query,setQuery]=useState('');
 const [uncontrolled,setUncontrolled]=useState(defaultValue);
 const [limit,setLimit]=useState(80);
 const resultList=useRef<HTMLSpanElement|null>(null),directChange=useRef(false);
 const nativeRef=useRef<HTMLSelectElement|null>(null),searchRef=useRef<HTMLInputElement|null>(null),searchId=useId();
 const label=String(props['aria-label']||props.name||'lista');
 const filtered=filterSelectChildren(children,open?query:'',value??uncontrolled);
 const results=open?directSelectResults(children,query):[];
 const currentValue=value??uncontrolled;
 const selected=new Set((Array.isArray(currentValue)?currentValue:[currentValue]).filter(v=>v!==undefined&&v!==null).map(String));
 useEffect(()=>{if(open&&!disabled)searchRef.current?.focus();},[open,disabled]);
 const close=()=>{setOpen(false);setQuery('');setLimit(80);nativeRef.current?.focus();};
 const choose=(next:string)=>{
  const select=nativeRef.current;if(!select||select.disabled||disabled)return;
  const option=Array.from(select.options).find(item=>item.value===next&&!item.disabled&&!(item.parentElement instanceof HTMLOptGroupElement&&item.parentElement.disabled));
  if(!option)return;
  if(!props.multiple&&select.value===next){close();return;}
  directChange.current=true;
  try{if(props.multiple)option.selected=!option.selected;else select.selectedIndex=option.index;
   // Preserve the real native change event, including target, selectedOptions and form behavior.
   select.dispatchEvent(new Event('change',{bubbles:true}));
  }finally{directChange.current=false;}
  if(!props.multiple)close();
 };
 const resultButtons=()=>Array.from(resultList.current?.querySelectorAll<HTMLButtonElement>('button[data-select-result]')||[]);
 return <span className={`inline-grid min-w-0 max-w-full grid-cols-[minmax(0,1fr)_auto] items-center gap-x-1 gap-y-1 align-top ${className?.includes('w-full')?'w-full':''}`}>
  <select {...props} ref={node=>{nativeRef.current=node;if(typeof ref==='function')ref(node);else if(ref)ref.current=node;}} disabled={disabled} value={value} defaultValue={defaultValue} className={className} onChange={event=>{if(value===undefined)setUncontrolled(props.multiple?Array.from(event.target.selectedOptions,option=>option.value):event.target.value);onChange?.(event);if(!(props.multiple&&directChange.current)){setOpen(false);setQuery('');setLimit(80);}}}>{filtered.children}</select>
  <button type="button" disabled={disabled} aria-label={`Pesquisar opções: ${label}`} title="Pesquisar nesta lista" aria-expanded={open&&!disabled} aria-controls={searchId} onClick={event=>{event.preventDefault();event.stopPropagation();if(open)close();else{if(value===undefined&&nativeRef.current)setUncontrolled(props.multiple?Array.from(nativeRef.current.selectedOptions,option=>option.value):nativeRef.current.value);setOpen(true);}}} className="ft-select-search-button rounded border border-slate-500 bg-slate-800 p-1.5 text-slate-100 hover:bg-slate-700 focus-visible:outline-2 focus-visible:outline-blue-400 disabled:cursor-not-allowed disabled:opacity-40"><Search size={14} aria-hidden="true"/></button>
  {open&&!disabled&&<span id={searchId} className="ft-select-search-panel col-span-2 min-w-0 rounded border border-slate-500 bg-slate-800 p-2 text-slate-100">
   <span className="flex items-center gap-1">
    <input ref={searchRef} type="search" aria-label={`Filtrar opções: ${label}`} aria-describedby={searchId+'-status'} data-collab-field={props['data-collab-field']} autoComplete="off" value={query} placeholder="Digite parte do nome para pesquisar…" onChange={event=>{setQuery(event.target.value);setLimit(80);}} onKeyDown={event=>{if(event.key==='Escape'){event.preventDefault();event.stopPropagation();close();}else if(event.key==='Enter'||event.key==='ArrowDown'){event.preventDefault();event.stopPropagation();if(event.key==='Enter'&&results.length===1)choose(results[0].value);else resultButtons()[0]?.focus();}}} className="min-w-0 flex-1 rounded border border-slate-500 bg-slate-900 px-2 py-1.5 text-sm font-normal text-white placeholder:text-slate-400"/>
    <button type="button" aria-label="Fechar pesquisa" onClick={event=>{event.preventDefault();event.stopPropagation();close();}} className="rounded p-1 text-slate-200 hover:bg-slate-700"><X size={14} aria-hidden="true"/></button>
   </span>
   <span id={searchId+'-status'} role="status" className="mt-1 block text-[11px] font-normal text-slate-200">{results.length?`${results.length} opção(ões) encontrada(s). Selecione diretamente nos resultados abaixo.`:'Nenhuma opção encontrada.'}</span>
   <span ref={resultList} role="group" aria-label={`Resultados da pesquisa: ${label}`} className="mt-2 block max-h-56 overflow-y-auto overscroll-contain rounded border border-slate-600" onKeyDown={event=>{const buttons=resultButtons(),index=buttons.indexOf(document.activeElement as HTMLButtonElement);if(event.key==='Escape'){event.preventDefault();event.stopPropagation();close();}else if(event.key==='ArrowDown'||event.key==='ArrowUp'){event.preventDefault();event.stopPropagation();if(event.key==='ArrowUp'&&index===0)searchRef.current?.focus();else buttons[Math.max(0,Math.min(buttons.length-1,index+(event.key==='ArrowDown'?1:-1)))]?.focus();}}}>
    {results.slice(0,limit).map(item=><button key={item.value} type="button" data-select-result="true" aria-pressed={selected.has(item.value)} onClick={event=>{event.preventDefault();event.stopPropagation();choose(item.value);}} className="ft-select-search-result flex w-full items-center justify-between gap-2 border-b border-slate-600 px-2 py-2 text-left text-xs font-normal text-slate-100 hover:bg-slate-700 focus-visible:outline-2 focus-visible:outline-blue-400" ><span className="min-w-0 break-words">{item.group&&<span className="block text-[10px] text-slate-300">{item.group}</span>}{item.label}</span>{selected.has(item.value)&&<span className="shrink-0 text-emerald-300" aria-hidden="true">✓</span>}</button>)}
    {!results.length&&<span className="block p-2 text-xs">Nenhum resultado para esta pesquisa.</span>}
    {results.length>limit&&<button type="button" className="w-full p-2 text-xs underline" onClick={event=>{event.preventDefault();event.stopPropagation();setLimit(n=>n+80);}}>Mostrar mais {Math.min(80,results.length-limit)} opções ({results.length-limit} restantes)</button>}
   </span>
  </span>}
 </span>;
});
