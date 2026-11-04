import React,{useMemo,useRef,useState} from 'react';
import type {ProcessTask} from '../types';
import type {EditableSettings} from '../services/advancedSettings';
import {renderConfiguredTemplate,VARIABLES} from '../services/advancedSettings';
import {FINANCIAL_COMMENT_TEMPLATES,financialCommentValues,renderFinancialComment} from '../utils/financialCommentTemplates';
import {GENERATOR_COMMENT_MODELS,generatorModelDefault} from '../utils/generatorCommentCatalog';
import {MUNICIPAL_TEMPLATE_CATALOG,MUNICIPAL_TEMPLATE_VARIABLES,buildMunicipalFeeOutputs,defaultMunicipalFeeValues,renderMunicipalFeeTemplate} from '../utils/municipalTransferFee';

type PatternGroup='financial'|'generator'|'municipal';
type PatternKey='financialTemplates'|'generatorTemplates'|'municipalTemplates';
const groupKey:Record<PatternGroup,PatternKey>={
 financial:'financialTemplates',generator:'generatorTemplates',municipal:'municipalTemplates',
};
const groupNames:Record<PatternGroup,string>={
 financial:'Comentários financeiros e contábeis',
 generator:'Gerador de comentários — Simulação',
 municipal:'Pagamentos — comentário, históricos e arquivo',
};
const variableDescriptions=[
 ...Object.keys(financialCommentValues({} as ProcessTask)).map(key=>({key,label:key})),
 ...VARIABLES.map(item=>({key:item.key,label:item.label})),
 ...MUNICIPAL_TEMPLATE_VARIABLES.map(item=>({key:item.key,label:item.label})),
 {key:'calculo.',label:'Cálculo personalizado (acrescente o ID)'},
];

export function CommentPatternSettings({settings,setSettings,tasks,isAdmin,onSave}:{
 settings:EditableSettings;
 setSettings:React.Dispatch<React.SetStateAction<EditableSettings>>;
 tasks:ProcessTask[];
 isAdmin:boolean;
 onSave:()=>void;
}){
 const [group,setGroup]=useState<PatternGroup>('financial');
 const [selectedIds,setSelectedIds]=useState<Record<PatternGroup,string>>({financial:'1',generator:'taxes',municipal:'publico'});
 const [sampleId,setSampleId]=useState('');
 const [search,setSearch]=useState('');
 const editorRef=useRef<HTMLTextAreaElement>(null);
 const catalog=useMemo(()=>group==='financial'
  ?FINANCIAL_COMMENT_TEMPLATES.map(item=>({id:item.id,label:item.title,defaultText:item.template}))
  :group==='generator'
   ?GENERATOR_COMMENT_MODELS.map(([id,label])=>({id,label,defaultText:generatorModelDefault(id)}))
   :MUNICIPAL_TEMPLATE_CATALOG.map(item=>({id:item.id,label:item.label,defaultText:'[TEXTO_PADRAO]'}))
 ,[group]);
 const selectedId=selectedIds[group];
 const selected=catalog.find(item=>item.id===selectedId)||catalog[0];
 const key=groupKey[group];
 const override=settings[key]?.[selected.id];
 const edited=override!==undefined && override!=='';
 const text=override??selected.defaultText;
 const update=(next:string)=>{
  setSettings(current=>({...current,[key]:{...(current[key]||{}),[selected.id]:next}}));
 };
 const restore=()=>{
  if(!window.confirm('Restaurar somente este padrão de comentário?'))return;
  setSettings(current=>{
   const updated={...(current[key]||{})};
   delete updated[selected.id];
   return {...current,[key]:updated};
  });
 };
 const sample=tasks.find(item=>item.id===sampleId)||tasks[0];
 const preview=useMemo(()=>{
  if(!sample)return text;
  if(group==='financial')return renderFinancialComment(text,financialCommentValues(sample)).text;
  if(group==='generator'){
   const values=financialCommentValues(sample);
   const configured=renderConfiguredTemplate(text,sample,settings);
   return renderFinancialComment(configured,values).text;
  }
  const values=defaultMunicipalFeeValues(sample);
  const defaults=buildMunicipalFeeOutputs(values);
  return renderMunicipalFeeTemplate(text,defaults.find(item=>item.id===selected.id)?.text||'',values);
 },[text,group,selected.id,sample,settings]);
 const placeholders=Array.from(new Map(
  [...variableDescriptions,...[...text.matchAll(/\[([^\]\n]+)\]/g)].map(match=>({key:match[1],label:match[1]}))]
   .filter(item=>(item.key+' '+item.label).toLocaleLowerCase('pt-BR').includes(search.toLocaleLowerCase('pt-BR')))
   .map(item=>[item.key,item])
 ).values()).slice(0,90);
 const insert=(name:string)=>{
  const el=editorRef.current;
  const start=el?.selectionStart??text.length,end=el?.selectionEnd??start;
  const token='['+name+']';
  update(text.slice(0,start)+token+text.slice(end));
  requestAnimationFrame(()=>{el?.focus();el?.setSelectionRange(start+token.length,start+token.length);});
 };
 return <section className="space-y-4 rounded-xl border border-slate-500 bg-slate-900/90 p-4 text-slate-100" aria-label="Editar padrões de comentários">
  <header className="space-y-1">
   <h2 className="text-base font-bold text-white">4. Editar cada padrão de comentário</h2>
   <p className="text-xs leading-5 text-slate-300">Selecione o grupo e o modelo. Edite o texto e as variáveis entre colchetes. Modelos alterados serão usados nos novos comentários gerados; comentários já editados e salvos em processos não serão substituídos.</p>
  </header>
  <div className="grid gap-3 sm:grid-cols-2">
   <label className="text-xs font-bold text-white">Grupo de comentários
    <select aria-label="Grupo dos padrões de comentário" value={group} onChange={e=>{setGroup(e.target.value as PatternGroup);setSearch('');}} className="mt-1 block w-full rounded border border-slate-500 bg-slate-800 p-2 text-sm text-white">
      {Object.entries(groupNames).map(([id,name])=><option key={id} value={id}>{name}</option>)}
    </select>
   </label>
   <label className="text-xs font-bold text-white">Padrão para editar
    <select aria-label="Padrão de comentário para editar" value={selected.id} onChange={e=>setSelectedIds(prev=>({...prev,[group]:e.target.value}))} className="mt-1 block w-full rounded border border-slate-500 bg-slate-800 p-2 text-sm text-white">
      {catalog.map(item=><option key={item.id} value={item.id}>{item.label}</option>)}
    </select>
   </label>
  </div>
  <div className="flex flex-wrap items-center justify-between gap-2">
   <p className="text-xs font-bold text-slate-200">{selected.label} <span className="ml-2 rounded border border-slate-500 px-2 py-1 text-[10px]">{edited?'Personalizado':'Padrão original'}</span></p>
   <button type="button" disabled={!isAdmin || !edited} onClick={restore} className="rounded border border-slate-400 px-3 py-2 text-xs font-semibold text-slate-100 hover:bg-slate-700 disabled:opacity-40">Restaurar este padrão</button>
  </div>
  <textarea ref={editorRef} aria-label={`Texto do padrão: ${selected.label}`} disabled={!isAdmin} value={text} onChange={e=>update(e.target.value)} rows={8} maxLength={30000} className="block w-full rounded-lg border border-slate-500 bg-slate-950 p-3 font-mono text-xs leading-6 text-white placeholder:text-slate-400" />
  <details className="rounded-lg border border-slate-600 bg-slate-800/80 p-3">
   <summary className="cursor-pointer text-xs font-bold text-slate-100">Inserir variável no cursor</summary>
   <input aria-label="Buscar variável do comentário" placeholder="Busque titular, valor, parcela, IPTU..." value={search} onChange={e=>setSearch(e.target.value)} className="my-2 block w-full rounded border border-slate-500 bg-slate-950 p-2 text-xs text-white placeholder:text-slate-400"/>
   <div className="flex max-h-44 flex-wrap gap-2 overflow-y-auto">
    {placeholders.map(item=><button key={item.key} type="button" disabled={!isAdmin} title={'['+item.key+']'} onClick={()=>insert(item.key)} className="rounded border border-slate-500 bg-slate-700 px-2 py-1 text-xs text-white hover:bg-indigo-700 disabled:opacity-40">{item.label}</button>)}
   </div>
  </details>
  <div className="space-y-2">
   <label className="block text-xs font-bold text-white">Prévia com dados de processo
    <select aria-label="Processo para prévia do padrão" value={sampleId} onChange={e=>setSampleId(e.target.value)} className="mt-1 block w-full rounded border border-slate-500 bg-slate-800 p-2 text-xs text-white">
     <option value="">Primeiro processo disponível</option>
     {tasks.map(item=><option key={item.id} value={item.id}>{item.processNumber} — {item.clientName}</option>)}
    </select>
   </label>
   <pre className="min-h-24 whitespace-pre-wrap break-words rounded-lg border border-slate-600 bg-slate-950 p-3 font-mono text-xs leading-6 text-emerald-200">{preview||'Sem texto gerado.'}</pre>
   <p className="text-xs text-amber-200">Variáveis sem valores permanecem entre colchetes para conferência. Os modelos de pagamentos preservam [PGTO_NUMNF] e [PGTO_NOMEFORNECEDOR] como marcadores contábeis.</p>
  </div>
  <button type="button" disabled={!isAdmin} onClick={onSave} className="rounded-lg bg-indigo-600 px-4 py-2 text-sm font-bold text-white hover:bg-indigo-500 disabled:opacity-50">Salvar padrões de comentários</button>
 </section>;
}
