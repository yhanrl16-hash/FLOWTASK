import React,{useEffect,useRef,useState} from 'react';
import {auth} from '../services/googleAuth';
import {getFunctions,httpsCallable} from 'firebase/functions';
import {PEXELS_CATEGORIES,FUTURISTIC_PRESET,type PexelsPhoto,type PexelsCategory} from '../utils/pexelsWallpapers';
import {WALLPAPER_PROVIDERS,PROVIDER_NAMES,publicWallpaperSearch,searchWithFallback,validRemoteWallpaper,normalizeWallpaperCredit,type WallpaperProvider,type ProviderPhoto,type ProviderPage} from '../utils/wallpaperProviders';
import type {LayoutColors} from './LayoutThemeSettings';
export function PexelsWallpaperGallery({value,onPreview}:{value:LayoutColors;onPreview:(patch:Partial<LayoutColors>)=>void}){
 const [category,setCategory]=useState<PexelsCategory>('futuristic'),[preferred,setPreferred]=useState<WallpaperProvider|'auto'>('auto'),[actual,setActual]=useState<WallpaperProvider|null>(null),[page,setPage]=useState(1),[results,setResults]=useState<ProviderPhoto[]>([]),[busy,setBusy]=useState(false),[notice,setNotice]=useState(''),[hasNext,setHasNext]=useState(false),[failed,setFailed]=useState<string[]>([]);
 const [transparency,setTransparency]=useState(65),[overlay,setOverlay]=useState(30),[blur,setBlur]=useState(0);
 const requestId=useRef(0);
 useEffect(()=>()=>{requestId.current++;},[]);
 const search=async(nextPage=1)=>{
  const current=++requestId.current;setBusy(true);setNotice('');setFailed([]);
  try{
   const response=await searchWithFallback(nextPage>1&&actual?actual:preferred,async provider=>{
    if(provider==='openverse'||provider==='wikimedia')return publicWallpaperSearch(provider,category,nextPage);
    if(!auth.currentUser)throw Error('Conta não autenticada.');
    const functions=getFunctions(auth.app);
    if(provider==='unsplash'){
     const call=httpsCallable<{category:PexelsCategory;page:number},ProviderPage>(functions,'searchUnsplashWallpapers',{timeout:12000});
     const {data}=await call({category,page:nextPage});
     return {...data,photos:(data.photos||[]).filter(p=>normalizeWallpaperCredit(p,p.wallpaper)&&validRemoteWallpaper(p.thumbnail))};
    }
    const call=httpsCallable<{category:PexelsCategory;page:number},{photos:PexelsPhoto[];hasNext:boolean}>(functions,'searchPexelsWallpapers',{timeout:12000});
    const {data}=await call({category,page:nextPage});
    const photos=(data.photos||[]).map(p=>({provider:'pexels' as const,id:String(p.id),wallpaper:p.wallpaper,thumbnail:p.thumbnail,title:p.alt,photographer:p.photographer,page:p.page,license:'Pexels License',licenseUrl:'https://www.pexels.com/license/'})).filter(p=>normalizeWallpaperCredit(p,p.wallpaper));
    return {photos,hasNext:data.hasNext};
   });
   if(requestId.current!==current)return;
   setResults(response.photos);setActual(response.provider);setPage(nextPage);setHasNext(response.hasNext);
   const attempts=response.attempts.map(a=>PROVIDER_NAMES[a.provider]+': '+(a.status==='empty'?'sem imagens elegíveis':'indisponível')).join(' · ');
   setNotice(response.provider?'Resultados de '+PROVIDER_NAMES[response.provider]+(attempts?' · Alternância automática: '+attempts:''):'Nenhum provedor retornou imagens elegíveis. '+attempts);
  }catch{if(requestId.current===current)setNotice('Não foi possível consultar os provedores. Use a coleção corporativa.');}finally{if(requestId.current===current)setBusy(false);}
 };
 const apply=async(photo:ProviderPhoto)=>{
  const credit=normalizeWallpaperCredit(photo,photo.wallpaper);if(!credit)return;
  setBusy(true);
  try{
   if(photo.provider==='unsplash'){
    const select=httpsCallable<{id:string},{registered:boolean}>(getFunctions(auth.app),'selectUnsplashWallpaper',{timeout:12000});
    if(!(await select({id:photo.id})).data.registered)throw Error('Seleção não registrada.');
   }
   onPreview({...FUTURISTIC_PRESET,wallpaper:photo.wallpaper,wallpaperCredit:credit,cardOpacity:100-transparency,photoOverlay:overlay,cardBlur:blur});
   setNotice('Prévia selecionada. Confirme no Design Studio para salvar.');
  }catch{setNotice('Não foi possível registrar a seleção. Tente outra imagem ou provedor.');}finally{setBusy(false);}
 };
 const reset=()=>{setResults([]);setPage(1);setActual(null);setHasNext(false);setNotice('');};
 return <section className="rounded-xl border border-slate-500 p-3 space-y-3" aria-label="Central multiprovedor de wallpapers">
 <header><h3 className="font-bold">Central de Temas e Wallpapers</h3><p className="text-xs">Openverse e Wikimedia sem chave. Unsplash e Pexels requerem configuração no servidor. Se um provedor falhar ou não tiver imagens elegíveis, a pesquisa tenta o próximo.</p></header>
 <div className="flex flex-wrap gap-2">{(['auto',...WALLPAPER_PROVIDERS] as const).map(id=><button type="button" key={id} disabled={busy} aria-pressed={preferred===id} onClick={()=>{setPreferred(id);reset();}} className={'rounded-lg border px-3 py-2 text-xs '+(preferred===id?'border-cyan-400 font-bold':'border-slate-500')}>{id==='auto'?'Automático':PROVIDER_NAMES[id]}</button>)}</div>
 <div className="flex flex-wrap gap-2">{PEXELS_CATEGORIES.map(([id,label])=><button type="button" key={id} disabled={busy} aria-pressed={category===id} onClick={()=>{setCategory(id);reset();}} className={'rounded-lg border px-3 py-2 text-xs '+(category===id?'border-cyan-400 font-bold':'border-slate-500')}>{label}</button>)}</div>
 <div className="grid gap-2 sm:grid-cols-3">{([{label:'Transparência dos cartões',n:transparency,set:setTransparency,max:100,unit:'%'},{label:'Escurecimento do cenário',n:overlay,set:setOverlay,max:100,unit:'%'},{label:'Desfoque dos cartões',n:blur,set:setBlur,max:36,unit:'px'}]).map(item=><label key={item.label} className="rounded border p-2 text-xs"><span className="flex justify-between gap-2">{item.label}<strong>{item.n}{item.unit}</strong></span><input type="range" min={0} max={item.max} value={item.n} onChange={e=>item.set(Number(e.target.value))} className="w-full"/></label>)}</div>
 {validRemoteWallpaper(value.wallpaper)&&<button type="button" className="rounded border px-3 py-2 text-xs" onClick={()=>onPreview({cardOpacity:100-transparency,photoOverlay:overlay,cardBlur:blur})}>Pré-visualizar ajustes na foto atual</button>}
 <div className="flex flex-wrap items-center gap-2"><button type="button" disabled={busy} className="rounded bg-indigo-700 px-3 py-2 text-white text-sm font-semibold disabled:opacity-50" onClick={()=>void search(1)}>{busy?'Consultando…':'Buscar wallpapers'}</button>{page>1&&<button type="button" disabled={busy} className="rounded border px-3 py-2 text-xs" onClick={()=>void search(page-1)}>Anterior</button>}{hasNext&&<button type="button" disabled={busy} className="rounded border px-3 py-2 text-xs" onClick={()=>void search(page+1)}>Próxima</button>}<span className="text-xs">Página {page}{actual?' · '+PROVIDER_NAMES[actual]:''}</span></div>
 {notice&&<p role="status" className="text-xs">{notice}</p>}
 <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">{results.map(photo=><article key={photo.provider+photo.id} className="rounded-lg border border-slate-500 p-2 space-y-1"><button type="button" disabled={busy||failed.includes(photo.id)} className="w-full text-left" aria-pressed={value.wallpaper===photo.wallpaper} onClick={()=>void apply(photo)}>{failed.includes(photo.id)?<div className="h-28 p-2">Imagem indisponível</div>:<img src={photo.thumbnail} alt={photo.title} className="h-28 w-full rounded object-cover" loading="lazy" referrerPolicy="no-referrer" onError={()=>setFailed(old=>[...old,photo.id])}/>}<span className="block text-xs font-semibold">{value.wallpaper===photo.wallpaper?'Selecionado':'Pré-visualizar wallpaper'}</span></button><a href={photo.authorUrl||photo.page} target="_blank" rel="noreferrer" className="text-xs underline">{photo.provider==='pexels'?<>Foto: {photo.photographer} / Pexels</>:<>Foto: {photo.photographer} / {PROVIDER_NAMES[photo.provider]}</>}</a><div className="text-xs"><a href={photo.page} target="_blank" rel="noreferrer" className="underline">Original</a> · {photo.licenseUrl?<a href={photo.licenseUrl} target="_blank" rel="noreferrer" className="underline">{photo.license}</a>:photo.license}</div></article>)}</div>
 </section>;
}
