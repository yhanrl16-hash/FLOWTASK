import {BRAND_IMAGE_CHANGED, BRAND_IMAGE_KEY, readBrandImage} from './brandImage';

export function syncBrandFavicon() {
 const link=document.querySelector<HTMLLinkElement>('link[rel="icon"]');
 if(!link)return ()=>{};
 const originalHref=link.href;
 const originalType=link.type;
 const update=()=>{
  const custom=readBrandImage();
  link.href=custom??originalHref;
  link.type=custom?'image/png':originalType;
 };
 const onStorage=(event:StorageEvent)=>{
  if(event.key===BRAND_IMAGE_KEY)update();
 };
 window.addEventListener(BRAND_IMAGE_CHANGED,update);
 window.addEventListener('storage',onStorage);
 update();
 return ()=>{
  window.removeEventListener(BRAND_IMAGE_CHANGED,update);
  window.removeEventListener('storage',onStorage);
  link.href=originalHref;
  link.type=originalType;
 };
}
