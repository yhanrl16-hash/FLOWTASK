import React from 'react';
export type LayoutColors = { sidebar: string; background: string; primary: string; accent: string; surface: string; wallpaper?: string };
export const DEFAULT_LAYOUT_COLORS: LayoutColors = { sidebar: '#102747', background: '#f5f7fb', primary: '#2563eb', accent: '#0e7490', surface: '#ffffff' };
export const LAYOUT_COLORS_KEY = 'flowtask_layout_colors_v1';
export const WALLPAPERS = [
 {name:'Escritório panorâmico',url:'https://images.unsplash.com/photo-1497366754035-f200968a6e72?auto=format&fit=crop&w=2000&q=80'},
 {name:'Escritório contemporâneo',url:'https://images.unsplash.com/photo-1497366811353-6870744d04b2?auto=format&fit=crop&w=2000&q=80'},
 {name:'Sala de reuniões',url:'https://images.unsplash.com/photo-1497366858526-0766cadbe8fa?auto=format&fit=crop&w=2000&q=80'},
] as const;
export const CUSTOM_WALLPAPER_KEY='flowtask_custom_wallpapers_v1';
export const validWallpaper=(url:unknown):url is string=>typeof url==='string'&&(
 WALLPAPERS.some(item=>item.url===url)||(/^data:image\/(jpeg|png|webp);base64,[a-zA-Z0-9+/=]+$/.test(url)&&url.length<850000)
);
export const loadCustomWallpapers=():string[]=>{
 try{const value=JSON.parse(localStorage.getItem(CUSTOM_WALLPAPER_KEY)||'[]');return Array.isArray(value)?value.filter(validWallpaper).filter(v=>v.startsWith('data:')).slice(0,3):[];}catch{return [];}
};
const valid = (value: unknown): value is string => typeof value === 'string' && /^#[0-9a-fA-F]{6}$/.test(value);
export function loadLayoutColors(): LayoutColors {
  try {
    const stored = JSON.parse(localStorage.getItem(LAYOUT_COLORS_KEY) || '{}') as Partial<LayoutColors>;
    return { sidebar: valid(stored.sidebar) ? stored.sidebar : DEFAULT_LAYOUT_COLORS.sidebar, background: valid(stored.background) ? stored.background : DEFAULT_LAYOUT_COLORS.background, primary: valid(stored.primary) ? stored.primary : DEFAULT_LAYOUT_COLORS.primary, accent: valid(stored.accent) ? stored.accent : DEFAULT_LAYOUT_COLORS.accent, surface: valid(stored.surface) ? stored.surface : DEFAULT_LAYOUT_COLORS.surface, wallpaper: validWallpaper(stored.wallpaper) ? stored.wallpaper : DEFAULT_LAYOUT_COLORS.wallpaper };
  } catch { return { ...DEFAULT_LAYOUT_COLORS }; }
}
const palettes: {name: string; colors: LayoutColors}[] = [
 {name: 'FLOWTASK original', colors: DEFAULT_LAYOUT_COLORS},
 {name: 'Azul noturno', colors: {sidebar:'#0f172a',background:'#eaf0f8',primary:'#1d4ed8',accent:'#0891b2',surface:'#ffffff'}},
 {name: 'Verde profissional', colors: {sidebar:'#11372f',background:'#f1f7f2',primary:'#166534',accent:'#0f766e',surface:'#ffffff'}},
 {name: 'Violeta', colors: {sidebar:'#292047',background:'#f7f5fc',primary:'#6d28d9',accent:'#7c3aed',surface:'#ffffff'}}
];
export function LayoutThemeSettings({value,onChange}:{value:LayoutColors;onChange:(value:LayoutColors)=>void}) {
 const [customPhotos,setCustomPhotos]=React.useState<string[]>(loadCustomWallpapers);
 const [photoError,setPhotoError]=React.useState('');
 const upload=async(file:File|undefined)=>{
  if(!file)return;
  if(!['image/jpeg','image/png','image/webp'].includes(file.type)){setPhotoError('Use JPEG, PNG ou WebP.');return;}
  if(file.size>12*1024*1024){setPhotoError('Imagem muito grande (máximo 12 MB).');return;}
  try{
   const image=await createImageBitmap(file);
   const ratio=Math.min(1,1600/Math.max(image.width,image.height));
   const canvas=document.createElement('canvas');canvas.width=Math.max(1,Math.round(image.width*ratio));canvas.height=Math.max(1,Math.round(image.height*ratio));
   const ctx=canvas.getContext('2d');if(!ctx)throw Error('Edição de imagem indisponível.');ctx.drawImage(image,0,0,canvas.width,canvas.height);image.close();
   const data=canvas.toDataURL('image/jpeg',.65);
   if(!validWallpaper(data))throw Error('A imagem excede o limite comprimido. Experimente outra foto.');
   const next=[data,...customPhotos.filter(p=>p!==data)].slice(0,3);
   localStorage.setItem(CUSTOM_WALLPAPER_KEY,JSON.stringify(next));setCustomPhotos(next);setPhotoError('');onChange({...value,wallpaper:data});
  }catch(e){setPhotoError('Não foi possível armazenar a foto neste navegador: '+String(e));}
 };
 const choose=(photo:string|undefined)=>{onChange({...value,wallpaper:photo});setPhotoError('');};
 const fields: { key: keyof LayoutColors; label: string; description: string }[] = [
  {key:'sidebar', label:'Menu lateral', description:'Fundo da navegação'},
  {key:'background',label:'Fundo da página',description:'Área externa aos painéis'},
  {key:'primary',label:'Cor principal',description:'Botões e seleção de menus'},
  {key:'accent',label:'Cor de destaque',description:'Detalhes de navegação'},
  {key:'surface',label:'Painéis e cartões',description:'Superfície dos conteúdos'}
 ];
 return <section className="space-y-5 rounded-xl border border-slate-200 bg-white p-5">
  <div><h2 className="text-lg font-bold text-slate-900">Aparência e cores da página</h2><p className="text-sm text-slate-600">Personalize o layout e veja as alterações imediatamente. A escolha é salva somente neste navegador, sem modificar a aparência de outros usuários.</p></div>
  <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-4">{palettes.map(p=><button key={p.name} type="button" onClick={()=>onChange({...p.colors})} className="rounded-lg border border-slate-200 p-3 text-left hover:border-blue-500"><span className="mb-2 flex overflow-hidden rounded-md" aria-hidden="true">{[p.colors.sidebar,p.colors.primary,p.colors.accent,p.colors.background].map((color,i)=><span key={i} className="h-7 flex-1" style={{backgroundColor:color}}/>)}</span><span className="text-xs font-semibold text-slate-800">{p.name}</span></button>)}</div>
  <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">{fields.map(f=><label key={f.key} className="flex items-center gap-3 rounded-lg border border-slate-200 p-3"><input type="color" value={value[f.key]} onChange={e=>onChange({...value,[f.key]:e.target.value})} aria-label={f.label} className="h-10 w-12 cursor-pointer rounded border border-slate-300 bg-white p-1"/><span className="min-w-0"><strong className="block text-sm text-slate-900">{f.label}</strong><small className="block text-xs text-slate-500">{f.description}</small><span className="font-mono text-xs text-slate-500">{value[f.key]}</span></span></label>)}</div>
  <div className="space-y-3 rounded-xl border border-slate-200 p-4">
   <div><h3 className="font-bold text-slate-900">Galeria de fundos fotográficos</h3><p className="text-xs text-slate-600">Escolha uma imagem ou adicione uma foto do computador. O fundo é pessoal e fica salvo neste navegador.</p></div>
   <div className="grid grid-cols-2 gap-3 md:grid-cols-3">
    {WALLPAPERS.map(photo=><button type="button" key={photo.name} onClick={()=>choose(photo.url)} aria-pressed={value.wallpaper===photo.url} className={`overflow-hidden rounded-lg border-2 p-1 text-left ${value.wallpaper===photo.url?'border-blue-500':'border-slate-200'}`}><img src={photo.url} alt="" loading="lazy" className="h-24 w-full rounded object-cover"/><span className="block p-1 text-xs font-semibold">{photo.name}</span></button>)}
    {customPhotos.map((photo,i)=><button type="button" key={i} onClick={()=>choose(photo)} aria-pressed={value.wallpaper===photo} className={`overflow-hidden rounded-lg border-2 p-1 text-left ${value.wallpaper===photo?'border-blue-500':'border-slate-200'}`}><img src={photo} alt="" className="h-24 w-full rounded object-cover"/><span className="block p-1 text-xs font-semibold">Minha foto {i+1}</span></button>)}
   </div>
   <div className="flex flex-wrap items-center gap-3"><label className="cursor-pointer rounded-lg bg-blue-700 px-4 py-2 text-sm font-semibold text-white">Adicionar foto<input className="sr-only" type="file" accept="image/png,image/jpeg,image/webp" onChange={e=>{void upload(e.target.files?.[0]);e.target.value='';}}/></label><button type="button" className="rounded-lg border px-4 py-2 text-sm font-semibold" onClick={()=>choose(undefined)}>Restaurar fundo padrão</button></div>
   {photoError&&<p role="alert" className="text-xs text-rose-600">{photoError}</p>}
   <p className="text-xs text-slate-500">Até 3 imagens pessoais, comprimidas para economizar espaço. As imagens não são enviadas ao Firestore nem compartilhadas com outros usuários.</p>
  </div>
  <div className="flex flex-wrap items-center justify-between gap-3"><p className="text-xs text-slate-500">Cores de alertas, erros, pagamentos e acessibilidade continuam preservadas.</p><button type="button" onClick={()=>onChange({...DEFAULT_LAYOUT_COLORS})} className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-semibold text-slate-700">Restaurar cores originais</button></div>
 </section>;
}
