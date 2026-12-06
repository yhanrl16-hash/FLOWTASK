import {validPexelsWallpaper,type PexelsCategory} from './pexelsWallpapers';
export const WALLPAPER_PROVIDERS=['openverse','wikimedia','unsplash','pexels'] as const;
export type WallpaperProvider=typeof WALLPAPER_PROVIDERS[number];
export const PROVIDER_NAMES:Record<WallpaperProvider,string>={openverse:'Openverse',wikimedia:'Wikimedia Commons',unsplash:'Unsplash',pexels:'Pexels'};
export type WallpaperCredit={provider:WallpaperProvider;wallpaper:string;title:string;photographer:string;page:string;authorUrl?:string;license:string;licenseUrl?:string};
export type ProviderPhoto=WallpaperCredit&{id:string;thumbnail:string};
export type ProviderPage={photos:ProviderPhoto[];hasNext:boolean};
export const CATEGORY_QUERY:Record<PexelsCategory,string>={futuristic:'futuristic architecture',space:'nebula galaxy',office:'modern office interior',nature:'mountain landscape',minimal:'minimalist architecture',seasonal:'Christmas lights'};
export function safeHttps(value:unknown):string|undefined{
 if(typeof value!=='string'||value.length>2048||/["'()\s\\]/.test(value))return;
 try{const u=new URL(value);if(u.protocol==='https:'&&!u.username&&!u.password&&!u.hash)return u.href;}catch{}
}
export function validRemoteWallpaper(value:unknown):value is string{
 if(validPexelsWallpaper(value))return true;
 const safe=safeHttps(value);if(!safe)return false;
 const u=new URL(safe);
 if(u.origin==='https://images.unsplash.com')return /^\/photo-\d+-[a-f0-9]+$/.test(u.pathname);
 if(u.origin==='https://upload.wikimedia.org')return /^\/wikipedia\/commons\//.test(u.pathname)&&/\.(jpg|jpeg|png|webp)$/i.test(u.pathname);
 if(/^https:\/\/live\.staticflickr\.com$/.test(u.origin))return /^\/\d+\/\d+_[a-z0-9_]+\.jpg$/i.test(u.pathname);
 if(u.origin==='https://cdn.stocksnap.io')return /^\/img-thumbs\//.test(u.pathname)&&/\.jpg$/i.test(u.pathname);
 return false;
}
export function normalizeWallpaperCredit(value:unknown,wallpaper:unknown):WallpaperCredit|undefined{
 if(!value||typeof value!=='object'||!validRemoteWallpaper(wallpaper))return;
 const c=value as Partial<WallpaperCredit>;
 if(c.wallpaper!==wallpaper||!WALLPAPER_PROVIDERS.includes(c.provider as WallpaperProvider)||typeof c.photographer!=='string'||!c.photographer.trim()||typeof c.title!=='string'||typeof c.license!=='string'||!c.license.trim())return;
 const page=safeHttps(c.page);if(!page)return;
 return {provider:c.provider!,wallpaper,title:c.title.slice(0,180),photographer:c.photographer.slice(0,250),page,authorUrl:safeHttps(c.authorUrl),license:c.license.slice(0,100),licenseUrl:safeHttps(c.licenseUrl)};
}
const plain=(s:unknown)=>typeof s==='string'?s.replace(/<[^>]*>/g,' ').replace(/\s+/g,' ').trim().slice(0,250):'';
const safeLicense=(s:unknown)=>typeof s==='string'&&/^(https:\/\/creativecommons\.org\/(licenses\/by\/[1-4]\.0|publicdomain\/(zero|mark)\/1\.0)\/?)([a-z-]+\/?)?$/i.test(s)?s:undefined;
function photo(p:ProviderPhoto):ProviderPhoto|undefined{
 const credit=normalizeWallpaperCredit(p,p.wallpaper);
 return credit&&validRemoteWallpaper(p.thumbnail)?{...credit,id:p.id,thumbnail:p.thumbnail}:undefined;
}
async function json(url:URL){
 const controller=new AbortController();const timer=setTimeout(()=>controller.abort(),9000);
 try{const res=await fetch(url,{signal:controller.signal,credentials:'omit'});if(!res.ok)throw Error('Consulta indisponível ('+res.status+').');return await res.json();}finally{clearTimeout(timer);}
}
export async function publicWallpaperSearch(provider:'openverse'|'wikimedia',category:PexelsCategory,page:number):Promise<ProviderPage>{
 const q=CATEGORY_QUERY[category];
 if(provider==='openverse'){
  const url=new URL('https://api.openverse.org/v1/images/');
  url.search=new URLSearchParams({q,license:'cc0,pdm,by',category:'photograph',page_size:'20',page:String(page),mature:'false'}).toString();
  const body=await json(url);
  const photos=(Array.isArray(body.results)?body.results:[]).flatMap((r:any)=>{
   const licenseUrl=safeLicense(r.license_url),title=plain(r.title),photographer=plain(r.creator);
   if(!licenseUrl||!title||!photographer||r.mature||!(r.width>=1200&&r.width>r.height)||!validRemoteWallpaper(r.url))return [];
   const p=photo({provider,id:String(r.id),wallpaper:r.url,thumbnail:r.url,title,photographer,page:r.foreign_landing_url,authorUrl:r.creator_url,license:String(r.license).toUpperCase()+' '+String(r.license_version||''),licenseUrl});
   return p?[p]:[];
  });
  return {photos,hasNext:page<5&&page<Number(body.page_count)};
 }
 const url=new URL('https://commons.wikimedia.org/w/api.php');
 url.search=new URLSearchParams({action:'query',generator:'search',gsrsearch:q+' filetype:bitmap',gsrnamespace:'6',gsrlimit:'20',gsroffset:String((page-1)*20),prop:'imageinfo',iiprop:'url|size|mime|extmetadata',iiurlwidth:'1920',format:'json',formatversion:'2',origin:'*'}).toString();
 const body=await json(url);
 if(body.error)throw Error('Wikimedia indisponível.');
 const photos=(Array.isArray(body.query?.pages)?body.query.pages:[]).flatMap((r:any)=>{
  const i=r.imageinfo?.[0],m=i?.extmetadata;
  if(!i||!m||!(i.width>=1200&&i.width>i.height)||!['image/jpeg','image/png','image/webp'].includes(i.mime))return [];
  const licenseUrl=safeLicense(m.LicenseUrl?.value),license=plain(m.LicenseShortName?.value);
  const photographer=plain(m.Attribution?.value||m.Artist?.value);
  if(!licenseUrl||!license||!photographer)return [];
  const p=photo({provider,id:String(r.pageid),title:plain(r.title?.replace(/^File:/,'')),photographer,wallpaper:i.thumburl||i.url,thumbnail:i.thumburl||i.url,page:i.descriptionurl,license,licenseUrl});
  return p?[p]:[];
 });
 return {photos,hasNext:page<5&&Boolean(body.continue)};
}
export function providerOrder(preferred:WallpaperProvider|'auto'):WallpaperProvider[]{
 return preferred==='auto'?[...WALLPAPER_PROVIDERS]:[preferred,...WALLPAPER_PROVIDERS.filter(p=>p!==preferred)];
}
export async function searchWithFallback(preferred:WallpaperProvider|'auto',search:(provider:WallpaperProvider)=>Promise<ProviderPage>){
 const attempts:{provider:WallpaperProvider;status:'empty'|'unavailable'}[]=[];
 for(const provider of providerOrder(preferred)){
  try{const data=await search(provider);if(data.photos.length)return {...data,provider,attempts};attempts.push({provider,status:'empty'});}catch{attempts.push({provider,status:'unavailable'});}
 }
 return {photos:[],hasNext:false,provider:null,attempts};
}
