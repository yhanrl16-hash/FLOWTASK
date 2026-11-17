import React from 'react';
import {HoloGlobe} from './HoloGlobe';

/** Decoração visual reutilizável: nunca cobre eventos de mouse nem de teclado.
 * Janelas menores usam SVG animado e transparente para poupar vídeos paralelos. */
export function WindowGlobe({prominent=false}:{prominent?:boolean}){
 return <div aria-hidden="true" className={`ft-window-globe pointer-events-none select-none ${prominent?'ft-window-globe-prominent':''}`}>
  <HoloGlobe size={prominent?620:270} svgOnly={!prominent}/>
 </div>;
}
