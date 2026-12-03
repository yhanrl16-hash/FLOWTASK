import React,{useEffect,useRef,useState} from 'react';

/** Only the text moves; its parent never grows to fit the identifier. */
export function ProcessIdentityMarquee({identity}:{identity:string}){
 const viewportRef=useRef<HTMLHeadingElement>(null);
 const textRef=useRef<HTMLSpanElement>(null);
 const [overflow,setOverflow]=useState(0);
 useEffect(()=>{
  const viewport=viewportRef.current,text=textRef.current;
  if(!viewport||!text)return;
  let active=true;
  const measure=()=>{
   if(!active)return;
   const distance=Math.max(0,Math.ceil(text.getBoundingClientRect().width-viewport.clientWidth));
   setOverflow(distance>1?distance:0);
  };
  measure();
  const observer=typeof ResizeObserver!=='undefined'?new ResizeObserver(measure):null;
  observer?.observe(viewport);observer?.observe(text);
  window.addEventListener('resize',measure);
  void document.fonts?.ready.then(measure);
  return ()=>{active=false;observer?.disconnect();window.removeEventListener('resize',measure);};
 },[identity]);
 return <h1 ref={viewportRef} tabIndex={0} className="ft-process-identity-marquee min-w-0 whitespace-nowrap cursor-text select-text font-semibold text-xs" title={identity} aria-label={'Nome da tarefa: '+identity}
  data-overflow={overflow>0} style={{'--ft-identity-distance':-overflow+'px','--ft-identity-duration':Math.max(6,overflow/32+2)+'s'} as React.CSSProperties}>
  <span key={identity} ref={textRef} className="ft-process-identity-marquee-text">{identity}</span>
 </h1>;
}
