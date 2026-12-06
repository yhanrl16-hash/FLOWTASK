import React,{useEffect,useRef,useState} from 'react';
import {getAuth} from 'firebase/auth';
import {getFunctions,httpsCallable} from 'firebase/functions';
import {PEXELS_CATEGORIES,FUTURISTIC_PRESET,validPexelsWallpaper,type PexelsPhoto,type PexelsCategory} from '../utils/pexelsWallpapers';
import type {LayoutColors} from './LayoutThemeSettings';
export function PexelsWallpaperGallery({value,onPreview}:{value:LayoutColors;onPreview:(patch:Partial<LayoutColors>)=>void}){
 const [category,setCategory]=useState<PexelsCategory>('futuristic'),[page,setPage]=useState(1),[results,setResults]=useState<PexelsPhoto[]>([]),[busy,setBusy]=useState(false),[notice,setNotice]=useState(''),[hasNext,setHasNext]=useState(false);
 const [transparency,setTransparency]=useState(65),[overlay,setOverlay]=useState(30),[blur,setBlur]=useState(0);
 const requestId=useRef(0);
 useEffect(()=>()=>{requestId.current++;},[]);
 const search=async(nextPage=1)=>{
  const current=++requestId.current;setBusy(true);setNotice('');
  try{
   const auth=getAuth();
   if(!auth.currentUser)throw Error('Entre com sua conta para consultar a galeria.');
   const call=httpsCallable<{category:PexelsCategory;page:number},{photos:PexelsPhoto[];hasNext:boolean}>(getFunctions(auth.app),'searchPexelsWallpapers');
   const {data}=await call({category,page:nextPage});
   if(requestId.current!==current)return;
   const photos=(Array.isArray(data.photos)?data.photos:[]).filter(p=>validPexelsWallpaper(p.wallpaper));
   setResults(photos);setPage(nextPage);setHasNext(data.hasNext);setNotice(photos.length?'':'Nenhuma fotografia encontrada.');
  }catch(e){if(requestId.current===current)setNotice(e instanceof Error?e.message:'Não foi possível consultar Pexels.');}finally{if(requestId.current===current)setBusy(false);}
 };
 const apply=(photo:PexelsPhoto)=>onPreview({...FUTURISTIC_PRESET,wallpaper:photo.wallpaper,cardOpacity:100-transparency,photoOverlay:overlay,cardBlur:blur});
 return <section className="rounded-xl border border-slate-500 p-3 space-y-3" aria-label="Central de Temas e Wallpapers Pexels">
 <header><h3 className="font-bold">Central de Temas e Wallpapers</h3><p className="text-xs">Galeria de fotografias de <a href="https://www.pexels.com/" target="_blank" rel="noreferrer" className="underline">Pexels</a>. Selecione uma categoria, consulte a galeria e escolha uma foto para pré-visualizar. Confirme no Design Studio para salvar.</p></header>
 <div className="flex flex-wrap gap-2">{PEXELS_CATEGORIES.map(([id,label])=><button type="button" key={id} disabled={busy} aria-pressed={category===id} onClick={()=>{setCategory(id);setResults([]);setPage(1);setHasNext(false);setNotice('');}} className={'rounded-lg border px-3 py-2 text-xs '+(category===id?'border-cyan-400 font-bold':'border-slate-500')}>{label}</button>)}</div>
 <div className="grid gap-2 sm:grid-cols-3">{([{label:'Transparência dos cartões',n:transparency,set:setTransparency,max:100,unit:'%'},{label:'Escurecimento do cenário',n:overlay,set:setOverlay,max:100,unit:'%'},{label:'Desfoque dos cartões',n:blur,set:setBlur,max:36,unit:'px'}]).map(item=><label key={item.label} className="rounded border p-2 text-xs"><span className="flex justify-between gap-2">{item.label}<strong>{item.n}{item.unit}</strong></span><input type="range" min={0} max={item.max} value={item.n} onChange={e=>item.set(Number(e.target.value))} className="w-full"/></label>)}</div>
 {validPexelsWallpaper(value.wallpaper)&&<button type="button" className="rounded border px-3 py-2 text-xs" onClick={()=>onPreview({cardOpacity:100-transparency,photoOverlay:overlay,cardBlur:blur})}>Pré-visualizar ajustes na foto atual</button>}
 <div className="flex flex-wrap items-center gap-2"><button type="button" disabled={busy} className="rounded bg-indigo-700 px-3 py-2 text-white text-sm font-semibold disabled:opacity-50" onClick={()=>void search(1)}>{busy?'Consultando…':'Buscar wallpapers'}</button>{page>1&&<button type="button" disabled={busy} className="rounded border px-3 py-2 text-xs" onClick={()=>void search(page-1)}>Anterior</button>}{hasNext&&<button type="button" disabled={busy} className="rounded border px-3 py-2 text-xs" onClick={()=>void search(page+1)}>Próxima</button>}<span className="text-xs">Página {page}</span></div>
 {notice&&<p role="status" className="text-xs">{notice}</p>}
 <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">{results.map(photo=><article key={photo.id} className="rounded-lg border border-slate-500 p-2 space-y-1"><button type="button" className="w-full text-left" aria-pressed={value.wallpaper===photo.wallpaper} onClick={()=>apply(photo)}><img src={photo.thumbnail} alt={photo.alt} className="h-28 w-full rounded object-cover" loading="lazy" referrerPolicy="no-referrer"/><span className="block text-xs font-semibold">{value.wallpaper===photo.wallpaper?'Selecionado':'Pré-visualizar wallpaper'}</span></button><a href={photo.page} target="_blank" rel="noreferrer" className="text-xs underline">Foto: {photo.photographer} / Pexels</a></article>)}</div>
 </section>;
}
