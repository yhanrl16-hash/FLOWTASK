import React from 'react';
import {AppearanceLivePreview} from './AppearanceLivePreview';
import {auditThemeContrast,suggestAccessibleTheme} from '../utils/themeContrastAudit';
import {FLOW_CATEGORY_KEYS,FLOW_CATEGORY_LABELS,FLOW_CATEGORY_COLORS,loadFlowPalette,saveFlowPalette} from '../utils/flowchartPalette';
import type {FlowCategory} from '../services/flowDiagrams';
export type LayoutColors = { sidebar: string; background: string; primary: string; accent: string; surface: string; wallpaper?: string; cardOpacity?: number; fontColor?: string; mutedColor?: string; headingColor?: string; linkColor?: string; inputTextColor?: string; inputBackground?: string; borderColor?: string; successColor?: string; warningColor?: string; dangerColor?: string; fontScale?: number; fontWeight?: number; contrast?: number; saturation?: number; radius?: number; photoOverlay?: number; navOpacity?: number; topbarOpacity?: number; lineHeight?: number; settingsTabBg?: string; settingsTabText?: string; settingsTabActiveText?: string; buttonText?: string; cardText?: string; sidebarText?: string; topbarText?: string; shadowStrength?: number; borderWidth?: number; letterSpacing?: number; navHoverOpacity?: number; buttonOpacity?: number; fieldOpacity?: number; focusWidth?: number; scrollbarWidth?: number; panelPadding?: number; transitionSpeed?: number; } ;
export const DEFAULT_LAYOUT_COLORS: LayoutColors = { sidebar:'#101c30',background:'#0b1321',primary:'#3269df',accent:'#78b4ff',surface:'#1b293d',cardOpacity:88,fontColor:'#eef4ff',mutedColor:'#c1cfe3',headingColor:'#ffffff',linkColor:'#a6ccff',inputTextColor:'#f8fafc',inputBackground:'#172438',borderColor:'#70839d',successColor:'#65dfb3',warningColor:'#ffd27b',dangerColor:'#ff8d9b',fontScale:100,fontWeight:400,contrast:100,saturation:100,radius:14,photoOverlay:85,navOpacity:93,topbarOpacity:95,lineHeight:150,settingsTabBg:'#1b293d',settingsTabText:'#e8f0fc',settingsTabActiveText:'#ffffff',buttonText:'#ffffff',cardText:'#f8fafc',sidebarText:'#e5efff',topbarText:'#f8fafc',shadowStrength:35,borderWidth:1,letterSpacing:0,navHoverOpacity:22,buttonOpacity:100,fieldOpacity:100,focusWidth:2,scrollbarWidth:9,panelPadding:16,transitionSpeed:200 };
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
/* Upgrade only untouched legacy default colors. Custom user choices are preserved. */
const LEGACY_DEFAULT_GLASSY_COLORS: Partial<LayoutColors> = {
 sidebar:'#102747',background:'#f5f7fb',primary:'#2563eb',accent:'#0e7490',
 surface:'#ffffff',fontColor:'#f8fafc',mutedColor:'#c0cbdc',headingColor:'#ffffff',
 linkColor:'#8fbbff',inputTextColor:'#ffffff',inputBackground:'#202633',
 borderColor:'#65728a',settingsTabBg:'#202a3c',settingsTabText:'#e8f0fc',
 cardText:'#f8fafc',sidebarText:'#e1e8f5',topbarText:'#f8fafc'
};
export function loadLayoutColors(): LayoutColors {
  try {
    const stored = JSON.parse(localStorage.getItem(LAYOUT_COLORS_KEY) || '{}') as Partial<LayoutColors>;
    for (const key of Object.keys(LEGACY_DEFAULT_GLASSY_COLORS) as (keyof LayoutColors)[]) {
      if (stored[key] === LEGACY_DEFAULT_GLASSY_COLORS[key]) {
        // Only migrate values identical to the old stock palette.
        (stored as Record<string,unknown>)[key] = DEFAULT_LAYOUT_COLORS[key];
      }
    }
    if (stored.cardOpacity === 55 && stored.background === DEFAULT_LAYOUT_COLORS.background) {
      stored.cardOpacity = DEFAULT_LAYOUT_COLORS.cardOpacity;
    }
    return { sidebar: valid(stored.sidebar) ? stored.sidebar : DEFAULT_LAYOUT_COLORS.sidebar, background: valid(stored.background) ? stored.background : DEFAULT_LAYOUT_COLORS.background, primary: valid(stored.primary) ? stored.primary : DEFAULT_LAYOUT_COLORS.primary, accent: valid(stored.accent) ? stored.accent : DEFAULT_LAYOUT_COLORS.accent, surface: valid(stored.surface) ? stored.surface : DEFAULT_LAYOUT_COLORS.surface, wallpaper: validWallpaper(stored.wallpaper) ? stored.wallpaper : DEFAULT_LAYOUT_COLORS.wallpaper, cardOpacity: typeof stored.cardOpacity==='number'&&Number.isFinite(stored.cardOpacity)?Math.min(95,Math.max(20,stored.cardOpacity)):DEFAULT_LAYOUT_COLORS.cardOpacity, ...Object.fromEntries((['fontColor','mutedColor','headingColor','linkColor','inputTextColor','inputBackground','borderColor','successColor','warningColor','dangerColor','settingsTabBg','settingsTabText','settingsTabActiveText','buttonText','cardText','sidebarText','topbarText'] as const).map(k=>[k,valid(stored[k])?stored[k]:DEFAULT_LAYOUT_COLORS[k]])),...Object.fromEntries((['fontScale','fontWeight','contrast','saturation','radius','photoOverlay','navOpacity','topbarOpacity','lineHeight','shadowStrength','borderWidth','letterSpacing','navHoverOpacity','buttonOpacity','fieldOpacity','focusWidth','scrollbarWidth','panelPadding','transitionSpeed'] as const).map(k=>[k,typeof stored[k]==='number'&&Number.isFinite(stored[k])?stored[k]:DEFAULT_LAYOUT_COLORS[k]])) } as LayoutColors;
  } catch { return { ...DEFAULT_LAYOUT_COLORS }; }
}
const palettes: {name: string; colors: LayoutColors}[] = [
 {name: 'Glassy V6 · padrão', colors: DEFAULT_LAYOUT_COLORS},
 {name: 'Azul noturno', colors: {...DEFAULT_LAYOUT_COLORS,sidebar:'#101c36',background:'#0c1528',primary:'#315cce',accent:'#a5c7ff',surface:'#1d2a45'}},
 {name: 'Verde profissional', colors: {...DEFAULT_LAYOUT_COLORS,sidebar:'#102e2b',background:'#0d201e',primary:'#176e5e',accent:'#79e6ca',surface:'#193732'}},
 {name: 'Violeta', colors: {...DEFAULT_LAYOUT_COLORS,sidebar:'#241c39',background:'#151125',primary:'#7045cd',accent:'#c1a7ff',surface:'#2b2340'}}
];

type RGB=[number,number,number];
const toHex=([r,g,b]:RGB)=>'#'+[r,g,b].map(n=>Math.round(Math.max(0,Math.min(255,n))).toString(16).padStart(2,'0')).join('');
const mix=(a:RGB,b:RGB,ratio:number):RGB=>a.map((n,i)=>Math.round(n*(1-ratio)+b[i]*ratio)) as RGB;
const luminance=(v:RGB)=>v.map(n=>{const c=n/255;return c<=.04045?c/12.92:((c+.055)/1.055)**2.4;}).reduce((sum,n,i)=>sum+n*[.2126,.7152,.0722][i],0);
export async function analyzeImagePalette(file:File):Promise<LayoutColors>{
 if(!['image/jpeg','image/png','image/webp'].includes(file.type)||file.size>12*1024*1024)throw Error('Use uma imagem JPEG, PNG ou WebP de até 12 MB.');
 const bmp=await createImageBitmap(file);
 try{
  const canvas=document.createElement('canvas');const scale=Math.min(1,96/Math.max(bmp.width,bmp.height));
  canvas.width=Math.max(1,Math.round(bmp.width*scale));canvas.height=Math.max(1,Math.round(bmp.height*scale));
  const context=canvas.getContext('2d',{willReadFrequently:true});if(!context)throw Error('Análise de imagem indisponível.');
  context.drawImage(bmp,0,0,canvas.width,canvas.height);
  const pixels=context.getImageData(0,0,canvas.width,canvas.height).data;
  const buckets=new Map<string,{color:RGB;count:number}>();
  for(let i=0;i<pixels.length;i+=4){
   if(pixels[i+3]<180)continue;
   const rgb:[number,number,number]=[pixels[i],pixels[i+1],pixels[i+2]];
   const key=rgb.map(c=>Math.round(c/32)).join('-');
   const entry=buckets.get(key);
   if(entry)entry.count++;else buckets.set(key,{color:rgb,count:1});
  }
  const ranked=[...buckets.values()].sort((a,b)=>b.count-a.count);
  if(!ranked.length)throw Error('Não foi possível encontrar cores suficientes nessa imagem.');
  const base=ranked[0].color;
  const vibrant=ranked.filter(e=>{const d=Math.max(...e.color)-Math.min(...e.color);return d>35&&luminance(e.color)>.04&&luminance(e.color)<.82;}).sort((a,b)=>b.count-a.count)[0]?.color||[87,155,255] as RGB;
  const primary=mix(vibrant,[110,160,245],.24);
  return {sidebar:toHex(mix(base,[10,13,25],.83)),background:toHex(mix(base,[15,18,27],.88)),surface:toHex(mix(base,[35,39,51],.82)),primary:toHex(primary),accent:toHex(mix(primary,[146,203,245],.35))};
 }finally{bmp.close();}
}

export function LayoutThemeSettings({value,onChange}:{value:LayoutColors;onChange:(value:LayoutColors)=>void}) {
 const contrastIssues=auditThemeContrast(value);
 const [customPhotos,setCustomPhotos]=React.useState<string[]>(loadCustomWallpapers);
 const [flowPalette,setFlowPalette]=React.useState(loadFlowPalette);
 const updateFlowColor=(key:FlowCategory,color:string)=>{const next={...flowPalette,[key]:color};setFlowPalette(next);try{saveFlowPalette(next);}catch{setPhotoError('Não foi possível salvar as cores dos fluxogramas neste navegador.');}};
 const [photoError,setPhotoError]=React.useState('');
 const [suggested,setSuggested]=React.useState<LayoutColors|null>(null);
 const [analyzing,setAnalyzing]=React.useState(false);
 const analyze=async(file:File|undefined)=>{if(!file)return;setAnalyzing(true);setPhotoError('');try{const palette=await analyzeImagePalette(file);setSuggested(palette);}catch(e){setPhotoError(e instanceof Error?e.message:String(e));}finally{setAnalyzing(false);}};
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
 const fields: { key: 'sidebar'|'background'|'primary'|'accent'|'surface'; label: string; description: string }[] = [
  {key:'sidebar', label:'Menu lateral', description:'Fundo da navegação'},
  {key:'background',label:'Fundo da página',description:'Área externa aos painéis'},
  {key:'primary',label:'Cor principal',description:'Botões e seleção de menus'},
  {key:'accent',label:'Cor de destaque',description:'Detalhes de navegação'},
  {key:'surface',label:'Painéis e cartões',description:'Superfície dos conteúdos'}
 ];
 return <section className="space-y-5 rounded-xl border border-slate-200 bg-white p-5">
  <div><h2 className="text-lg font-bold text-slate-900">Aparência e cores da página</h2><p className="text-sm text-slate-600">Personalize o layout e veja as alterações imediatamente. A escolha é salva somente neste navegador, sem modificar a aparência de outros usuários.</p></div>
  <section aria-label="Auditoria de contraste das cores personalizadas"
    className="rounded-xl border border-cyan-400 bg-slate-950 p-4 text-white" style={{color:'#f8fafc',backgroundColor:'#0b1321'}}>
    <div className="flex flex-wrap items-start justify-between gap-3">
      <div>
        <h3 className="text-base font-extrabold" style={{color:'#ffffff'}}>Verificação automática de contraste</h3>
        <p className="mt-1 text-xs" style={{color:'#cbd5e1'}}>
          Compara as cores de texto e fundo da sua personalização. O mínimo para texto comum é 4,5:1.
          Em fotos, gradientes e superfícies translúcidas, a comparação é apenas de referência.
        </p>
      </div>
      <span className="rounded-lg border border-slate-500 px-3 py-1 text-xs font-bold" style={{color:'#ffffff'}}>
        {contrastIssues.length?contrastIssues.length+' combinações insuficientes':'Combinações verificadas'}
      </span>
    </div>
    {contrastIssues.length>0?<div className="mt-3 space-y-2">
      {contrastIssues.map(issue=><div key={issue.label}
        className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-slate-500 bg-slate-800 p-2 text-xs"
        style={{backgroundColor:'#1e293b',color:'#f8fafc'}}>
        <span className="font-semibold">{issue.label} — {issue.ratio.toFixed(2)}:1</span>
        <span className="flex items-center gap-2">
          <span className="rounded px-2 py-1" style={{backgroundColor:issue.background,color:issue.foreground}}>Texto atual</span>
          <span className="rounded px-2 py-1" style={{backgroundColor:issue.background,color:issue.recommended}}>Sugestão legível</span>
        </span>
      </div>)}
      <button type="button" onClick={()=>onChange(suggestAccessibleTheme(value))}
        className="rounded-lg bg-cyan-300 px-4 py-2 text-xs font-extrabold text-slate-950">
        Corrigir apenas as combinações de texto reprovadas
      </button>
    </div>:<p role="status" className="mt-3 text-sm font-semibold" style={{color:'#6ee7b7'}}>
      As combinações sólidas configuradas passaram na comparação. Elementos com foto ou transparência devem ser conferidos na interface.
    </p>}
  </section>
  <div className="grid items-start gap-5 xl:grid-cols-2">
   <div className="min-w-0 space-y-5">
  <div className="space-y-3 rounded-xl border border-blue-300/50 p-4">
    <h3 className="font-bold text-slate-900">Tema inteligente por imagem</h3>
    <p className="text-xs text-slate-600">Envie uma imagem para identificar cores e gerar uma combinação harmoniosa com a interface escura. A foto é analisada no navegador e não é enviada a servidores.</p>
    <label className="inline-block cursor-pointer rounded-lg bg-blue-700 px-4 py-2 text-sm font-semibold text-white">Analisar imagem<input type="file" className="sr-only" accept="image/jpeg,image/png,image/webp" onChange={e=>{void analyze(e.target.files?.[0]);e.target.value='';}}/></label>
    {analyzing&&<p role="status" className="text-xs text-slate-500">Identificando as cores da imagem...</p>}
    {suggested&&<div className="space-y-3"><div className="flex gap-2">{(['sidebar','background','surface','primary','accent'] as const).map(k=><div key={k} className="min-w-0 flex-1"><div className="h-10 rounded-md border border-white/20" style={{background:suggested[k]}}/><span className="block truncate text-[10px] text-slate-500">{k}</span></div>)}</div><div className="flex flex-wrap gap-2"><button type="button" onClick={()=>{onChange({...value,...suggested});setSuggested(null);}} className="rounded-lg bg-blue-700 px-4 py-2 text-xs font-semibold text-white">Aplicar paleta sugerida</button><button type="button" onClick={()=>setSuggested(null)} className="rounded-lg border px-4 py-2 text-xs">Descartar</button></div></div>}
  </div>
  <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-4">{palettes.map(p=><button key={p.name} type="button" onClick={()=>onChange({...p.colors})} className="rounded-lg border border-slate-200 p-3 text-left hover:border-blue-500"><span className="mb-2 flex overflow-hidden rounded-md" aria-hidden="true">{[p.colors.sidebar,p.colors.primary,p.colors.accent,p.colors.background].map((color,i)=><span key={i} className="h-7 flex-1" style={{backgroundColor:color}}/>)}</span><span className="text-xs font-semibold text-slate-800">{p.name}</span></button>)}</div>
  <div className="rounded-xl border border-slate-200 p-4 space-y-2"><div className="flex justify-between gap-3"><label htmlFor="ft-card-opacity" className="text-sm font-bold">Transparência dos cards</label><span className="text-xs font-semibold">{100-(value.cardOpacity??55)}% transparente</span></div><input id="ft-card-opacity" type="range" min="20" max="95" step="5" value={value.cardOpacity??55} onChange={e=>onChange({...value,cardOpacity:Number(e.target.value)})} className="w-full accent-blue-500"/><p className="text-xs text-slate-500">Ajusta a opacidade dos painéis translúcidos de todas as guias, login e carregamento. O contraste dos textos permanece preservado.</p></div>
  <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">{fields.map(f=><label key={f.key} className="flex items-center gap-3 rounded-lg border border-slate-200 p-3"><input type="color" value={value[f.key]} onChange={e=>onChange({...value,[f.key]:e.target.value})} aria-label={f.label} className="h-10 w-12 cursor-pointer rounded border border-slate-300 bg-white p-1"/><span className="min-w-0"><strong className="block text-sm text-slate-900">{f.label}</strong><small className="block text-xs text-slate-500">{f.description}</small><span className="font-mono text-xs text-slate-500">{value[f.key]}</span></span></label>)}</div>
  <div className="space-y-4 rounded-xl border border-slate-200 p-4">
    <h3 className="font-bold text-slate-900">Personalização avançada · cores e legibilidade</h3>
    <p className="text-xs text-slate-500">Configure separadamente fontes, títulos, links, campos, bordas e estados. Alterações aplicadas imediatamente. Cores de alertas continuam acompanhadas de texto e ícones.</p>
    {([
      {title:'01 · Textos e tipografia',description:'Textos dos cartões, títulos, links, tamanhos e legibilidade em todas as telas.',colors:[['fontColor','Texto principal'],['mutedColor','Texto secundário'],['headingColor','Títulos'],['linkColor','Links e ações'],['cardText','Texto dos cartões']],ranges:[['fontScale','Tamanho global da fonte',80,135,5,'%'],['fontWeight','Peso do texto',300,700,100,''],['lineHeight','Espaçamento entre linhas',120,190,5,'%'],['letterSpacing','Espaçamento entre letras',-1,3,.5,'px'],['contrast','Contraste do conteúdo',80,150,5,'%']]},
      {title:'02 · Barra superior',description:'Pesquisa, atalhos, botões e perfil exibidos na parte superior do sistema.',colors:[['topbarText','Texto da barra superior'],['buttonText','Texto dos botões']],ranges:[['topbarOpacity','Opacidade da barra superior',20,100,5,'%'],['buttonOpacity','Opacidade dos botões',50,100,5,'%']]},
      {title:'03 · Menu lateral e navegação',description:'Barra de guias do lado esquerdo, itens de navegação e destaque ao passar o mouse.',colors:[['sidebarText','Texto do menu lateral']],ranges:[['navOpacity','Opacidade do menu lateral',20,100,5,'%'],['navHoverOpacity','Destaque ao passar o mouse',0,70,5,'%'],['scrollbarWidth','Largura da barra de rolagem',5,16,1,'px']]},
      {title:'04 · Abas da Central de Configurações',description:'Guias Configurações gerais, Aparência e cores, Preferências administrativas e demais opções.',colors:[['settingsTabBg','Fundo das guias de configurações'],['settingsTabText','Texto das guias de configurações'],['settingsTabActiveText','Texto da guia ativa']],ranges:[]},
      {title:'05 · Cartões, painéis e Dashboard',description:'Cartões dos processos, indicadores, blocos do Dashboard, bordas e aparência dos painéis.',colors:[['borderColor','Bordas e divisórias']],ranges:[['radius','Arredondamento dos cartões',0,28,2,'px'],['shadowStrength','Intensidade das sombras',0,80,5,'%'],['borderWidth','Espessura das bordas',0,4,1,'px'],['panelPadding','Espaçamento dos painéis',8,32,2,'px']]},
      {title:'06 · Formulários e campos editáveis',description:'Campos de busca, texto, seletores e indicadores de foco no preenchimento dos processos.',colors:[['inputTextColor','Texto dos campos'],['inputBackground','Fundo dos campos']],ranges:[['fieldOpacity','Opacidade dos campos',50,100,5,'%'],['focusWidth','Espessura do foco acessível',1,5,1,'px']]},
      {title:'07 · Alertas e estados financeiros',description:'Cores semânticas de sucesso, aviso e erro. Não modifica cálculos, status ou prazos.',colors:[['successColor','Sucesso'],['warningColor','Atenção'],['dangerColor','Erro e perigo']],ranges:[]},
      {title:'08 · Fotografia e efeitos',description:'Foto de fundo, intensidade da sobreposição, saturação e animações da interface.',colors:[],ranges:[['photoOverlay','Escurecimento da fotografia',20,95,5,'%'],['saturation','Saturação de cores',60,150,5,'%'],['transitionSpeed','Velocidade das transições',0,500,50,'ms']]}
    ] as const).map(group=><details key={group.title} open={group.title.startsWith('01')} className="rounded-xl border border-slate-200 p-3">
      <summary className="cursor-pointer font-bold text-sm">{group.title}</summary>
      <p className="my-2 text-xs text-slate-500">{group.description}</p>
      {group.colors.length>0&&<div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">{group.colors.map(([key,label])=><label key={key} className="flex items-center gap-3 rounded-lg border p-2 text-sm"><input aria-label={label} type="color" value={value[key]||DEFAULT_LAYOUT_COLORS[key]} onChange={e=>onChange({...value,[key]:e.target.value})} className="h-9 w-12 cursor-pointer rounded"/><span><strong className="block">{label}</strong><small className="font-mono">{value[key]||DEFAULT_LAYOUT_COLORS[key]}</small></span></label>)}</div>}
      {group.ranges.length>0&&<div className="mt-3 grid gap-3 sm:grid-cols-2">{group.ranges.map(([key,label,min,max,step,unit])=><label key={key} className="block rounded-lg border p-3 text-xs"><span className="mb-2 flex justify-between gap-2 font-semibold"><span>{label}</span><output>{value[key]??DEFAULT_LAYOUT_COLORS[key]}{unit}</output></span><input className="w-full accent-blue-500" type="range" min={min} max={max} step={step} value={value[key]??DEFAULT_LAYOUT_COLORS[key]} onChange={e=>onChange({...value,[key]:Number(e.target.value)})}/></label>)}</div>}
    </details>)}
    <div className="flex flex-wrap gap-2"><button type="button" className="rounded border px-3 py-2 text-xs font-semibold" onClick={()=>onChange({...value,...Object.fromEntries(Object.keys(DEFAULT_LAYOUT_COLORS).filter(k=>!['sidebar','background','primary','accent','surface','wallpaper','cardOpacity'].includes(k)).map(k=>[k,(DEFAULT_LAYOUT_COLORS as unknown as Record<string,unknown>)[k]]))})}>Restaurar apenas parâmetros avançados</button></div>
  </div>
  <section className="space-y-3 rounded-xl border border-slate-200 p-4" aria-label="Cores dos fluxogramas">
    <h3 className="font-bold text-slate-900">Fluxogramas · Cores por categoria</h3>
    <p className="text-xs text-slate-500">Personalize o fundo de cada categoria. A cor aparece automaticamente nos blocos correspondentes, inclusive nos fluxogramas já cadastrados. Os vínculos e títulos permanecem intactos.</p>
    <div className="grid gap-2">{FLOW_CATEGORY_KEYS.map(key=><label key={key} className="flex items-center gap-3 rounded-lg border p-2 text-xs"><input type="color" aria-label={'Cor de '+FLOW_CATEGORY_LABELS[key]} value={flowPalette[key]} onChange={e=>updateFlowColor(key,e.target.value)} className="h-9 w-12 cursor-pointer rounded"/><span className="flex-1 font-semibold">{FLOW_CATEGORY_LABELS[key]}</span><span className="font-mono">{flowPalette[key]}</span></label>)}</div>
    <button type="button" onClick={()=>{setFlowPalette({...FLOW_CATEGORY_COLORS});try{saveFlowPalette({...FLOW_CATEGORY_COLORS});}catch{setPhotoError('Falha ao restaurar paleta dos fluxogramas.');}}} className="rounded-lg border px-3 py-2 text-xs font-semibold">Restaurar cores dos fluxogramas</button>
    <p className="text-xs text-slate-500">As cores são preferências deste navegador. Para sincronizá-las com outros dispositivos será necessário um armazenamento compartilhado.</p>
  </section>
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
   </div>
   <aside className="min-w-0 xl:sticky xl:top-5 xl:self-start" aria-label="Prévia fixa da aparência">
    <AppearanceLivePreview value={value}/>
   </aside>
  </div>
 </section>;
}
