import React,{useRef,useState} from 'react';

export const IDENTITY_WIDTH_MIN=18;
export const IDENTITY_WIDTH_MAX=60;
export const IDENTITY_WIDTH_DEFAULT=32;
export function clampIdentityWidth(value:number):number{
 return Number.isFinite(value)?Math.min(IDENTITY_WIDTH_MAX,Math.max(IDENTITY_WIDTH_MIN,Math.round(value*10)/10)):IDENTITY_WIDTH_DEFAULT;
}

export function ProcessHeaderResizeHandle({width,onChange}:{width:number|null;onChange:(value:number|null)=>void}){
 const drag=useRef<{pointer:number;startX:number;startWidth:number;available:number}|null>(null);
 const [dragging,setDragging]=useState(false);
 const measure=(element:HTMLElement)=>{
  const parent=element.parentElement;
  const identity=element.previousElementSibling;
  if(!parent||!identity)return null;
  const style=getComputedStyle(parent);
  const available=parent.clientWidth-(parseFloat(style.paddingLeft)||0)-(parseFloat(style.paddingRight)||0);
  return available>0?{available,startWidth:identity.getBoundingClientRect().width}:null;
 };
 const stop=()=>{drag.current=null;setDragging(false);};
 return <div role="separator" tabIndex={0} aria-label="Redimensionar identificação e controle de prioridade"
  aria-orientation="vertical" aria-valuemin={IDENTITY_WIDTH_MIN} aria-valuemax={IDENTITY_WIDTH_MAX}
  aria-valuenow={clampIdentityWidth(width??IDENTITY_WIDTH_DEFAULT)}
  title="Arraste para ajustar a largura. Duplo clique para restaurar."
  className="ft-process-header-resize-handle" data-dragging={dragging}
  onPointerDown={event=>{
   if(event.button!==0||!event.isPrimary)return;
   const size=measure(event.currentTarget);
   if(!size)return;
   event.preventDefault();
   event.currentTarget.focus({preventScroll:true});
   event.currentTarget.setPointerCapture(event.pointerId);
   drag.current={pointer:event.pointerId,startX:event.clientX,...size};
   setDragging(true);
  }}
  onPointerMove={event=>{
   const current=drag.current;
   if(!current||current.pointer!==event.pointerId)return;
   onChange(clampIdentityWidth((current.startWidth+event.clientX-current.startX)/current.available*100));
  }}
  onPointerUp={event=>{if(drag.current?.pointer===event.pointerId)stop();}}
  onPointerCancel={stop} onLostPointerCapture={stop}
  onDoubleClick={()=>onChange(null)}
  onKeyDown={event=>{
   const size=measure(event.currentTarget);
   const actual=size?size.startWidth/size.available*100:width??IDENTITY_WIDTH_DEFAULT;
   let next:number|null;
   switch(event.key){
    case 'ArrowLeft':next=clampIdentityWidth(actual-(event.shiftKey?5:1));break;
    case 'ArrowRight':next=clampIdentityWidth(actual+(event.shiftKey?5:1));break;
    case 'Home':next=IDENTITY_WIDTH_MIN;break;
    case 'End':next=IDENTITY_WIDTH_MAX;break;
    case 'Enter':next=null;break;
    default:return;
   }
   event.preventDefault();onChange(next);
  }}><span aria-hidden="true"/></div>;
}
