import {BRAND_IMAGE_CHANGED, BRAND_IMAGE_KEY, readBrandImage} from './brandImage';

const FRAME_COUNT=16;
const FRAME_MS=65;
const PAUSE_MS=5000;

/** Draw a single tapered ribbon around the original mark. */
function buildRibbonFrames(logo:HTMLImageElement):string[]{
 const canvas=document.createElement('canvas');
 canvas.width=canvas.height=64;
 const ctx=canvas.getContext('2d');
 if(!ctx)return [];
 return Array.from({length:FRAME_COUNT},(_,frame)=>{
  ctx.clearRect(0,0,64,64);
  ctx.drawImage(logo,12,12,40,40);
  const angle=frame/FRAME_COUNT*2*Math.PI;
  ctx.lineCap='round';
  for(let segment=0;segment<9;segment++){
   ctx.beginPath();
   ctx.ellipse(32,33,27,21,-0.3,angle+segment*.29,angle+(segment+1)*.29);
   ctx.lineWidth=2+segment*.36;
   ctx.strokeStyle=`rgba(38, ${110+segment*15}, 255, ${.25+segment*.085})`;
   ctx.stroke();
  }
  return canvas.toDataURL('image/png');
 });
}

export function syncBrandFavicon() {
 const link=document.querySelector<HTMLLinkElement>('link[rel="icon"]');
 if(!link)return ()=>{};
 const originalHref=link.href;
 const originalType=link.type;
 const reducedMotion=window.matchMedia('(prefers-reduced-motion: reduce)');
 const logo=new Image();
 let frames:string[]=[];
 let timer:number|undefined;
 const stop=()=>window.clearTimeout(timer);
 const update=()=>{
  stop();
  const custom=readBrandImage();
  link.href=custom??originalHref;
  link.type=custom?'image/png':originalType;
  if(custom||reducedMotion.matches||document.hidden||!frames.length)return;
  let frame=0;
  const play=()=>{
   if(frame===frames.length){update();return;}
   link.type='image/png';
   link.href=frames[frame++];
   timer=window.setTimeout(play,FRAME_MS);
  };
  timer=window.setTimeout(play,PAUSE_MS);
 };
 logo.onload=()=>{
  try{frames=buildRibbonFrames(logo);}catch{frames=[];}
  update();
 };
 logo.src=originalHref;
 const onStorage=(event:StorageEvent)=>{
  if(event.key===BRAND_IMAGE_KEY||event.key===null)update();
 };
 window.addEventListener(BRAND_IMAGE_CHANGED,update);
 window.addEventListener('storage',onStorage);
 document.addEventListener('visibilitychange',update);
 reducedMotion.addEventListener('change',update);
 update();
 return ()=>{
  stop();
  logo.onload=null;
  window.removeEventListener(BRAND_IMAGE_CHANGED,update);
  window.removeEventListener('storage',onStorage);
  document.removeEventListener('visibilitychange',update);
  reducedMotion.removeEventListener('change',update);
  link.href=originalHref;
  link.type=originalType;
 };
}
