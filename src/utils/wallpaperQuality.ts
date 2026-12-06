import {CORPORATE_WALLPAPERS} from './corporateWallpapers';
// Upgrade only known gallery URLs; keep saved preferences and local images intact.
export const DEFAULT_WALLPAPER='https://images.unsplash.com/photo-1497366754035-f200968a6e72?auto=format&fit=crop&w=2000&q=80';
const preset=/^https:\/\/images\.unsplash\.com\/photo-(1497366754035-f200968a6e72|1497366811353-6870744d04b2|1497366858526-0766cadbe8fa)\?auto=format&fit=crop&w=2000&q=80$/;
export function wallpaperWidth(width:number,height:number,dpr:number):number{
 const required=Math.max(width,height*16/9)*Math.max(1,Math.min(3,dpr||1));
 return [960,1440,1920,2560,3840].find(size=>size>=required)??3840;
}
export function wallpaperSource(url:string|undefined,width:number):string{
 const source=url??DEFAULT_WALLPAPER;
 return (preset.test(source)||CORPORATE_WALLPAPERS.some(photo=>photo.url===source))?source.replace('w=2000&q=80','w='+Math.max(320,Math.min(3840,Math.round(width)||1920))+'&q=88'):source;
}
// Retain the existing local-storage budget.
export const WALLPAPER_DATA_LIMIT=850000;
export async function prepareWallpaper(file:File):Promise<string>{
 const image=await createImageBitmap(file);
 try{
  const canvas=document.createElement('canvas');
  const context=canvas.getContext('2d');
  if(!context)throw Error('Edição de imagem indisponível.');
  const longest=Math.max(image.width,image.height);
  for(const limit of [3840,2560,1920,1600,1280,960]){
   const ratio=Math.min(1,limit/longest);
   canvas.width=Math.max(1,Math.round(image.width*ratio));
   canvas.height=Math.max(1,Math.round(image.height*ratio));
   context.imageSmoothingEnabled=true;
   context.imageSmoothingQuality='high';
   context.drawImage(image,0,0,canvas.width,canvas.height);
   for(const quality of [.94,.88,.82,.76]){
    const webp=canvas.toDataURL('image/webp',quality);
    const data=webp.startsWith('data:image/webp;')?webp:canvas.toDataURL('image/jpeg',quality);
    if(data.length<WALLPAPER_DATA_LIMIT&&/^data:image\/(webp|jpeg);base64,/.test(data))return data;
   }
  }
  throw Error('A imagem excede o limite de armazenamento local. Experimente outra foto.');
 }finally{image.close();}
}
