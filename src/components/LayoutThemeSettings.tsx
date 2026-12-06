import {CORPORATE_WALLPAPERS} from '../utils/corporateWallpapers';
import {validRemoteWallpaper,normalizeWallpaperCredit,type WallpaperCredit} from '../utils/wallpaperProviders';
import {WALLPAPER_DATA_LIMIT} from '../utils/wallpaperQuality';
import React from 'react';
import {normalizeDesignTheme} from '../utils/designStudioThemes';
import {DesignStudio} from './DesignStudio';
import type {ThemePreview} from '../utils/designStudioPreview';
export type LayoutColors = { themeId?: string; cardBlur?: number; globeOpacity?: number; globeBrightness?: number; globeContrast?: number; globeSaturation?: number; globeSize?: number; globeRed?: number; globeGreen?: number; globeBlue?: number; sidebar: string; background: string; primary: string; accent: string; surface: string; wallpaper?: string; wallpaperCredit?: WallpaperCredit; cardOpacity?: number; fontColor?: string; mutedColor?: string; headingColor?: string; linkColor?: string; inputTextColor?: string; inputBackground?: string; borderColor?: string; successColor?: string; warningColor?: string; dangerColor?: string; fontScale?: number; fontWeight?: number; contrast?: number; saturation?: number; radius?: number; photoOverlay?: number; navOpacity?: number; topbarOpacity?: number; lineHeight?: number; settingsTabBg?: string; settingsTabText?: string; settingsTabActiveText?: string; buttonText?: string; cardText?: string; sidebarText?: string; topbarText?: string; shadowStrength?: number; borderWidth?: number; letterSpacing?: number; navHoverOpacity?: number; buttonOpacity?: number; fieldOpacity?: number; focusWidth?: number; scrollbarWidth?: number; panelPadding?: number; transitionSpeed?: number; } ;
export const DEFAULT_LAYOUT_COLORS: LayoutColors = { sidebar:'#101c30',background:'#0b1321',primary:'#3269df',accent:'#78b4ff',surface:'#1b293d',cardOpacity:92,fontColor:'#eef4ff',mutedColor:'#c1cfe3',headingColor:'#ffffff',linkColor:'#a6ccff',inputTextColor:'#f8fafc',inputBackground:'#172438',borderColor:'#70839d',successColor:'#65dfb3',warningColor:'#ffd27b',dangerColor:'#ff8d9b',fontScale:100,fontWeight:400,contrast:100,saturation:100,radius:14,photoOverlay:85,navOpacity:93,topbarOpacity:95,lineHeight:150,settingsTabBg:'#1b293d',settingsTabText:'#e8f0fc',settingsTabActiveText:'#ffffff',buttonText:'#ffffff',cardText:'#f8fafc',sidebarText:'#e5efff',topbarText:'#f8fafc',shadowStrength:35,borderWidth:1,letterSpacing:0,navHoverOpacity:22,buttonOpacity:100,fieldOpacity:100,focusWidth:2,scrollbarWidth:9,panelPadding:16,transitionSpeed:200 };
export const LAYOUT_COLORS_KEY = 'flowtask_layout_colors_v1';
export const WALLPAPERS = [
 {name:'Escritório panorâmico',url:'https://images.unsplash.com/photo-1497366754035-f200968a6e72?auto=format&fit=crop&w=2000&q=80'},
 {name:'Escritório contemporâneo',url:'https://images.unsplash.com/photo-1497366811353-6870744d04b2?auto=format&fit=crop&w=2000&q=80'},
 {name:'Sala de reuniões',url:'https://images.unsplash.com/photo-1497366858526-0766cadbe8fa?auto=format&fit=crop&w=2000&q=80'},
] as const;
export const CUSTOM_WALLPAPER_KEY='flowtask_custom_wallpapers_v1';
export const validWallpaper=(url:unknown):url is string=>typeof url==='string'&&(
 validRemoteWallpaper(url)||CORPORATE_WALLPAPERS.some(item=>item.url===url)||WALLPAPERS.some(item=>item.url===url)||(/^data:image\/(jpeg|png|webp);base64,[a-zA-Z0-9+/=]+$/.test(url)&&url.length<WALLPAPER_DATA_LIMIT)
);
export const loadCustomWallpapers=():string[]=>{
 try{const value=JSON.parse(localStorage.getItem(CUSTOM_WALLPAPER_KEY)||'[]');return Array.isArray(value)?value.filter(validWallpaper).filter(v=>v.startsWith('data:')).slice(0,3):[];}catch{return [];}
};
/* Migrate older stock colors; named themes now replace arbitrary color pairs. */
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
    // Preserve saved opacity, including 55%; no forced legacy reset.
    return normalizeDesignTheme({...DEFAULT_LAYOUT_COLORS,...stored,wallpaper:validWallpaper(stored.wallpaper)?stored.wallpaper:undefined,wallpaperCredit:normalizeWallpaperCredit(stored.wallpaperCredit,stored.wallpaper)},DEFAULT_LAYOUT_COLORS);
  } catch { return normalizeDesignTheme(DEFAULT_LAYOUT_COLORS,DEFAULT_LAYOUT_COLORS); }
}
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

export function LayoutThemeSettings(props:{value:LayoutColors;preview:ThemePreview|null;onPreview:(value:LayoutColors,protocol?:0|1)=>void;onApply:()=>void;onDiscard:()=>void;compareSaved:boolean;onCompare:()=>void;seasonal?:React.ReactNode;navigation?:React.ReactNode}) {
 return <DesignStudio {...props}/>;
}
