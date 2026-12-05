import React,{useState} from 'react';
import {BookOpen,ExternalLink,Search} from 'lucide-react';
import {filterKnowledge,knowledgeCategories,type KnowledgeCategory} from '../content/flowKnowledge';

export function FlowKnowledgeView(){
 const [query,setQuery]=useState('');
 const [category,setCategory]=useState<KnowledgeCategory|'all'>('all');
 const [studiesOnly,setStudiesOnly]=useState(false);
 const articles=filterKnowledge(query,category,studiesOnly);
 return <section aria-label="Central de conhecimento profissional" className="space-y-4 rounded-xl border border-slate-600 bg-slate-950 p-4 text-slate-100 sm:p-5">
  <div className="flex items-start gap-3"><BookOpen aria-hidden="true" className="mt-1 shrink-0 text-emerald-300" size={22}/><div><h2 className="font-bold text-white">Biblioteca profissional</h2><p className="mt-1 text-sm text-slate-200">Conhecimento para um ambiente de trabalho saudável, respeitoso e colaborativo. Conteúdo educativo, sem vínculo com SLA, rankings ou avaliação individual.</p></div></div>
  <div className="flex flex-wrap items-end gap-3">
   <label className="min-w-0 flex-1 basis-52 text-xs font-semibold">Pesquisar conteúdo<span className="relative mt-1 block"><Search size={16} aria-hidden="true" className="absolute left-3 top-3 text-slate-300"/><input type="search" value={query} onChange={e=>setQuery(e.target.value)} placeholder="Fones, pausas, comunicação..." className="w-full rounded-lg border border-slate-500 bg-slate-900 py-2.5 pl-9 pr-3 text-sm text-white placeholder:text-slate-400 focus-visible:outline focus-visible:outline-2 focus-visible:outline-emerald-300"/></span></label>
   <label className="min-w-0 flex-1 basis-52 text-xs font-semibold">Categoria<select value={category} onChange={e=>setCategory(e.target.value as KnowledgeCategory|'all')} className="mt-1 block w-full rounded-lg border border-slate-500 bg-slate-900 p-2.5 text-sm text-white"><option value="all">Todas as categorias</option>{knowledgeCategories.map(item=><option key={item} value={item}>{item}</option>)}</select></label>
   <label className="flex items-center gap-2 py-2 text-sm"><input type="checkbox" checked={studiesOnly} onChange={e=>setStudiesOnly(e.target.checked)} className="accent-emerald-500"/> Apenas estudos científicos</label>
  </div>
  <div className="flex items-center justify-between gap-2"><p role="status" className="text-xs text-slate-300">{articles.length} {articles.length===1?'conteúdo encontrado':'conteúdos encontrados'}</p>{(query||category!=='all'||studiesOnly)&&<button type="button" onClick={()=>{setQuery('');setCategory('all');setStudiesOnly(false);}} className="rounded border border-slate-500 px-3 py-1 text-xs text-white hover:bg-slate-800">Limpar filtros</button>}</div>
  {articles.length===0?<p className="rounded-lg border border-slate-600 p-4 text-sm text-slate-200">Nenhum conteúdo corresponde aos filtros selecionados.</p>:<div className="grid items-start gap-3 lg:grid-cols-2">{articles.map(article=><article key={article.id} className="min-w-0 space-y-2 rounded-lg border border-slate-600 bg-slate-900 p-4">
   <p className="text-xs font-semibold text-emerald-300">{article.category} · {article.kind}</p>
   <h3 className="text-base font-bold text-white">{article.title}</h3><p className="text-sm leading-relaxed text-slate-200">{article.summary}</p>
   <details className="rounded border border-slate-600 p-3"><summary className="cursor-pointer text-sm font-semibold text-white">Aplicação, limites e referências</summary><div className="mt-3 space-y-3 text-sm leading-relaxed text-slate-200">
    <div><h4 className="font-semibold text-white">Aplicação no trabalho</h4><p>{article.application}</p></div><div><h4 className="font-semibold text-white">Limitações</h4><p>{article.limitations}</p></div>
    <div><h4 className="font-semibold text-white">Referências</h4>{article.sources.length?<ul className="mt-1 space-y-2">{article.sources.map(source=><li key={source.url}><a href={source.url} target="_blank" rel="noopener noreferrer" className="inline-flex items-start gap-1 break-words text-emerald-300 underline underline-offset-2"><span>{source.label}</span><ExternalLink size={13} aria-hidden="true" className="mt-1 shrink-0"/></a></li>)}</ul>:<p>Guia conceitual introdutório; sem referência científica específica cadastrada.</p>}</div>
   </div></details>
  </article>)}</div>}
  <p className="border-t border-slate-600 pt-3 text-xs text-slate-300">Material consultivo: não constitui política da empresa, prescrição médica ou autorização para modificar procedimentos. A biblioteca inicial é somente leitura; a pesquisa não é armazenada.</p>
 </section>;
}
