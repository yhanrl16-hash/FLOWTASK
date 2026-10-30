import React, {useEffect, useRef} from 'react';
import {startLoadingCube} from '../utils/loadingCube';

/** Keep mounted for the entire pending state, including recoverable loading errors. */
export function FlowtaskLoading() {
 const canvas=useRef<HTMLCanvasElement>(null), name=useRef<HTMLDivElement>(null), fallback=useRef<HTMLDivElement>(null);
 useEffect(()=>{
  if(!canvas.current||!name.current||!fallback.current)return;
  return startLoadingCube(canvas.current,name.current,fallback.current);
 },[]);
 return <div className="ft-loading-cube" aria-label="FLOWTASK — carregando">
  <canvas ref={canvas} className="ft-loading-cube-canvas" aria-hidden="true" />
  <div ref={fallback} className="ft-loading-cube-fallback" hidden aria-hidden="true"><img src="/favicon.svg?v=dynamic-fold-1" alt="" /></div>
  <div ref={name} className="ft-loading-cube-name" aria-hidden="true">FLOWTASK</div>
 </div>;
}
