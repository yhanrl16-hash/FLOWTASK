import React from 'react';
import {HoloGlobe} from './holograms/HoloGlobe';

/** Shared holographic identity used whenever FLOWTASK is validating or loading. */
export function FlowtaskLoading() {
 return <div className="ft-loading-cube flex flex-col items-center justify-center gap-2" aria-label="FLOWTASK — carregando" role="status">
  <div className="w-44 max-w-full aspect-square" aria-hidden="true">
   <HoloGlobe size={176} className="h-full w-full"/>
  </div>
  <div className="ft-loading-cube-name" aria-hidden="true">FLOWTASK</div>
 </div>;
}
