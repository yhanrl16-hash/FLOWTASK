import React,{useState} from 'react';
import {CORPORATE_WALLPAPERS} from '../utils/corporateWallpapers';
import {wallpaperSource} from '../utils/wallpaperQuality';

const categories=['Todos','Interiores','Reuniões','Recepções','Arquitetura'] as const;
type Category=typeof categories[number];

export function CorporateWallpaperGallery({selected,onSelect}:{selected?:string;onSelect:(url:string)=>void}){
 const [category,setCategory]=useState<Category>('Todos');
 const [failed,setFailed]=useState<string[]>([]);
 const [loaded,setLoaded]=useState<string[]>([]);
 const [attempt,setAttempt]=useState(0);
 const visible=CORPORATE_WALLPAPERS.filter(photo=>category==='Todos'||photo.category===category);
 return <section aria-label="Galeria corporativa" className="space-y-3 rounded-xl border border-slate-500 p-3">
  <header><h3 className="font-bold">Coleção corporativa</h3><p className="text-xs">Fotografias selecionadas do Unsplash, sem chave de API. Escolha um cenário para pré-visualizar; confirme no Design Studio para salvar.</p></header>
  <nav aria-label="Categorias corporativas" className="flex flex-wrap gap-2">{categories.map(item=><button key={item} type="button" aria-pressed={category===item} onClick={()=>setCategory(item)} className={'rounded-lg border px-3 py-2 text-xs font-semibold '+(category===item?'border-cyan-400':'border-slate-500')}>{item}</button>)}</nav>
  <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">{visible.map(photo=><article key={photo.url+':'+attempt} className="space-y-1 rounded-lg border border-slate-500 p-2">
   <button type="button" aria-pressed={selected===photo.url} disabled={failed.includes(photo.url)||!loaded.includes(photo.url)} onClick={()=>onSelect(photo.url)} className="w-full text-left disabled:opacity-70">
    {failed.includes(photo.url)?<div className="flex aspect-video items-center justify-center rounded border p-2 text-xs">Imagem temporariamente indisponível</div>:<img src={wallpaperSource(photo.url,480)} alt={photo.name} className="aspect-video w-full rounded object-cover" loading="lazy" decoding="async" referrerPolicy="no-referrer" onLoad={()=>setLoaded(old=>old.includes(photo.url)?old:[...old,photo.url])} onError={()=>setFailed(old=>old.includes(photo.url)?old:[...old,photo.url])}/>}
    <span className="block text-xs font-semibold">{photo.name}{selected===photo.url?' · Selecionado':''}</span>
   </button>
   <a href={photo.source} target="_blank" rel="noreferrer" className="block text-xs underline">Foto: {photo.author} / Unsplash</a>
  </article>)}</div>
  {failed.length>0&&<button type="button" className="rounded border px-3 py-2 text-xs" onClick={()=>{setFailed([]);setLoaded([]);setAttempt(n=>n+1);}}>Tentar carregar novamente</button>}
 </section>;
}
