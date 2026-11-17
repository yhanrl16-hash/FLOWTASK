import React from 'react';
import {HoloGlobe} from './HoloGlobe';

/** Globo exibido em área reservada do cabeçalho, sem sobrepor conteúdo.
 * Apenas a visualização do processo usa a variante em vídeo. */
export function WindowGlobe({prominent=false}:{prominent?:boolean}){
 return <div aria-hidden="true" className={`ft-window-globe ${prominent?'ft-window-globe-prominent':''}`}>
  <HoloGlobe size={prominent?120:64} svgOnly={!prominent}/>
 </div>;
}
