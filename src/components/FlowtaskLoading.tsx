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
  <div ref={fallback} className="ft-loading-cube-fallback" hidden aria-hidden="true"><svg width="129" height="129" viewBox="0 0 120 120" aria-hidden="true"><path d="M60 10 108 36 60 64 12 36Z" fill="#fafafa"/><path d="M12 36 60 64 60 114 12 86Z" fill="#62b44a"/><path d="M60 64 108 36 108 86 60 114Z" fill="#ed4a37"/><path d="M60 10 108 36 108 86 60 114 12 86 12 36Z M12 36 60 64 108 36 M60 64V114" fill="none" stroke="#161c22" strokeWidth="4" strokeLinejoin="round"/></svg></div>
  <div ref={name} className="ft-loading-cube-name" aria-hidden="true">FLOWTASK</div>
 </div>;
}
