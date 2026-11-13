/**
 * Modo Corrente — proteção conservadora de contraste para controles interativos.
 * Não edita informações financeiras nem dados de processos.
 *
 * O contraste usa a cor computada real. Superfícies com imagem/gradiente,
 * transparência não resolvida ou elementos sem texto não são alteradas.
 */
export type RGB = {r:number;g:number;b:number;a:number};
export const MIN_FORM_CONTRAST=4.5;
const DARK_INK='#101827';
const LIGHT_INK='#ffffff';
export function parseCssColor(color:string):RGB|null {
 const value=color.trim().toLowerCase();
 let hex=/^#([\da-f]{3}|[\da-f]{4}|[\da-f]{6}|[\da-f]{8})$/i.exec(value)?.[1];
 if(hex){
  if(hex.length===3||hex.length===4)hex=[...hex].map(x=>x+x).join('');
  const r=parseInt(hex.slice(0,2),16),g=parseInt(hex.slice(2,4),16),b=parseInt(hex.slice(4,6),16);
  const a=hex.length===8?parseInt(hex.slice(6,8),16)/255:1;
  return {r,g,b,a};
 }
 if(value==='transparent')return {r:0,g:0,b:0,a:0};
 const rgba=/^rgba?\(\s*([\d.]+)(?:\s*,\s*|\s+)([\d.]+)(?:\s*,\s*|\s+)([\d.]+)(?:\s*[,/]\s*|\s*\/\s*)([\d.]+)\s*\)$/.exec(value);
 const rgb=/^rgb\(\s*([\d.]+)(?:\s*,\s*|\s+)([\d.]+)(?:\s*,\s*|\s+)([\d.]+)\s*\)$/.exec(value);
 const match=rgba||rgb;
 if(!match)return null;
 const values=[Number(match[1]),Number(match[2]),Number(match[3])];
 const a=rgba?Number(match[4]):1;
 if(values.some(x=>!Number.isFinite(x)||x<0||x>255)||!Number.isFinite(a)||a<0||a>1)return null;
 return {r:values[0],g:values[1],b:values[2],a};
}
export function compositeColor(front:RGB,back:RGB):RGB {
 const a=front.a+back.a*(1-front.a);
 if(a===0)return {r:0,g:0,b:0,a:0};
 return {
  r:(front.r*front.a+back.r*back.a*(1-front.a))/a,
  g:(front.g*front.a+back.g*back.a*(1-front.a))/a,
  b:(front.b*front.a+back.b*back.a*(1-front.a))/a,
  a,
 };
}
const linear=(v:number)=>{const c=v/255;return c<=0.04045?c/12.92:((c+0.055)/1.055)**2.4;};
export function relativeLuminance(rgb:RGB):number {
 return 0.2126*linear(rgb.r)+0.7152*linear(rgb.g)+0.0722*linear(rgb.b);
}
export function contrastRatio(a:RGB,b:RGB):number {
 const l1=relativeLuminance(a),l2=relativeLuminance(b);
 return (Math.max(l1,l2)+0.05)/(Math.min(l1,l2)+0.05);
}
export function readableInk(background:RGB):string {
 const dark=parseCssColor(DARK_INK)!;
 const light=parseCssColor(LIGHT_INK)!;
 return contrastRatio(dark,background)>=contrastRatio(light,background)?DARK_INK:LIGHT_INK;
}
export function needsContrastCorrection(text:RGB,background:RGB,minimum=MIN_FORM_CONTRAST):boolean {
 return text.a>=0.95&&background.a>=0.95&&contrastRatio(text,background)<minimum;
}
function findBackground(element:Element):RGB|null {
 const layers:RGB[]=[];
 let cursor:Element|null=element;
 while(cursor){
  const css=getComputedStyle(cursor);
  if(css.backgroundImage!=='none')return null; // não escolher cor às cegas sobre fotografias ou gradientes
  const color=parseCssColor(css.backgroundColor);
  if(color===null)return null;
  layers.push(color);
  if(color.a>=0.999)break;
  cursor=cursor.parentElement;
 }
 if(!layers.length)return null;
 let effective:RGB={r:255,g:255,b:255,a:1};
 for(let i=layers.length-1;i>=0;i--)effective=compositeColor(layers[i],effective);
 return effective;
}
const FIELDS='input:not([type="hidden"]):not([type="color"]):not([type="checkbox"]):not([type="radio"]):not([type="range"]):not([type="file"]),textarea,select,button,[role="textbox"],[role="button"]';
/* Textos estáticos também precisam de contraste. A verificação é conservadora:
 * apenas nós visíveis, opacos, com texto direto e fundo computável (sem imagem).
 * Não substituir cores semânticas se já houver contraste AA.
 */
const STATIC_TEXT='h1,h2,h3,h4,h5,h6,p,th,td,li,label,legend,summary,caption,small,strong,span';
const TEXT_CONTAINER_SKIP='[role="alert"],[role="status"],[aria-hidden="true"],.ft-color-note,svg,button,input,select,textarea,[contenteditable="true"]';
function hasDirectText(node:HTMLElement):boolean {
 return Array.from(node.childNodes).some(child=>child.nodeType===3&&Boolean(child.textContent?.trim()));
}

const original=new WeakMap<HTMLElement,{color:string;priority:string;webkit:string;webkitPriority:string;custom:string;customPriority:string;text:RGB}>();
export function scanInteractiveContrast(root:ParentNode=document):number {
 if(typeof document==='undefined'||typeof getComputedStyle!=='function')return 0;
 let corrected=0;
 const controls=Array.from(root.querySelectorAll<HTMLElement>(FIELDS)).slice(0,1600);
 const texts=Array.from(root.querySelectorAll<HTMLElement>(STATIC_TEXT))
  .filter(node=>hasDirectText(node)&&!node.closest(TEXT_CONTAINER_SKIP)).slice(0,2400);
 for(const node of [...controls,...texts]){
  if(node.closest('[hidden],[aria-hidden="true"]')||node.getClientRects().length===0)continue;
  if(node.matches('input[type="button"],input[type="submit"],input[type="reset"]')||node.matches('button')&&!node.textContent?.trim())continue;
  const bg=findBackground(node);
  if(!bg||bg.a<0.95)continue;
  const previous=original.get(node);
  const computed=getComputedStyle(node);
  // Não usar contraste "calculado" para um texto apagado por opacity/filter.
  // Não tocar em texto que use imagens, gradients, SVG ou efeito de blend.
  if(computed.opacity!=='1'||computed.mixBlendMode!=='normal'||computed.filter!=='none')continue;
  const effectiveFill=computed.webkitTextFillColor&&computed.webkitTextFillColor!=='currentcolor'
    ?parseCssColor(computed.webkitTextFillColor):null;
  const text=previous?.text||effectiveFill||parseCssColor(computed.color);
  if(!text)continue;
  const desired=needsContrastCorrection(text,bg)?readableInk(bg):null;
  if(!desired){
   if(previous){
    if(previous.color)node.style.setProperty('color',previous.color,previous.priority);
    else node.style.removeProperty('color');
    if(previous.webkit)node.style.setProperty('-webkit-text-fill-color',previous.webkit,previous.webkitPriority);
    else node.style.removeProperty('-webkit-text-fill-color');
    if(previous.custom)node.style.setProperty('--ft-corrente-ink',previous.custom,previous.customPriority);
    else node.style.removeProperty('--ft-corrente-ink');
    node.classList.remove('ft-auto-contrast-fixed');
    original.delete(node);
   }
   continue;
  }
  if(previous&&node.style.getPropertyValue('color')===desired&&node.classList.contains('ft-auto-contrast-fixed'))continue;
  if(!previous){
   original.set(node,{
    color:node.style.getPropertyValue('color'),
    priority:node.style.getPropertyPriority('color'),
    webkit:node.style.getPropertyValue('-webkit-text-fill-color'),
    webkitPriority:node.style.getPropertyPriority('-webkit-text-fill-color'),
    custom:node.style.getPropertyValue('--ft-corrente-ink'),
    customPriority:node.style.getPropertyPriority('--ft-corrente-ink'),
    text,
   });
  }
  node.style.setProperty('color',desired,'important');
  node.style.setProperty('-webkit-text-fill-color',desired,'important');
  node.style.setProperty('--ft-corrente-ink',desired);
  node.classList.add('ft-auto-contrast-fixed');
  corrected++;
 }
 return corrected;
}
export function startGlobalContrastGuard(root:HTMLElement=document.getElementById('root')!):()=>void {
 if(!root||typeof MutationObserver==='undefined'||typeof requestAnimationFrame!=='function')return ()=>{};
 let frame=0,stopped=false;
 const scan=()=>{frame=0;if(!stopped)scanInteractiveContrast(root);};
 const request=()=>{if(!frame&&!stopped)frame=requestAnimationFrame(scan);};
 const observer=new MutationObserver(mutations=>{
  if(mutations.some(m=>m.type==='childList'||m.target===root||m.target===document.body||
   (m.type==='attributes'&&!(m.target instanceof HTMLElement&&original.has(m.target)))))
   request();
 });
 observer.observe(root,{subtree:true,childList:true,attributes:true,attributeFilter:['class','style','hidden']});
 observer.observe(document.body,{attributes:true,attributeFilter:['class','style']});
 observer.observe(document.documentElement,{attributes:true,attributeFilter:['class','style']});
 window.addEventListener('resize',request,{passive:true});
 root.addEventListener('focusin',request);
 request();
 return ()=>{
  stopped=true;observer.disconnect();if(frame)cancelAnimationFrame(frame);
  window.removeEventListener('resize',request);root.removeEventListener('focusin',request);
 };
}
