import React,{useState} from 'react';
import type {ProcessCategory,Stage} from '../types';
import {suggestMatrixComment} from '../utils/matrixCommentSuggestions';
export function MatrixCommentSuggestions({category,stage}:{category:ProcessCategory;stage:Stage}){
 const suggestion=suggestMatrixComment(category,stage);
 const [feedback,setFeedback]=useState('');
 const copy=async(value:string)=>{
  try{await navigator.clipboard.writeText(value);setFeedback('Copiado.');}
  catch{setFeedback('Cópia automática indisponível. Selecione o texto e copie manualmente.');}
 };
 if(suggestion.special)return <div className="min-w-[190px] space-y-1"><strong className="block">Modelo próprio de arquivo/finalização</strong><p className="text-xs">{suggestion.guidance}</p></div>;
 return <div className="min-w-[230px] space-y-2">
 <span className="block font-semibold">Marcadores recomendados · pré-selecionados no modelo sugerido</span>
 <div className="flex flex-wrap gap-1">{suggestion.markers.map(marker=><button type="button" key={marker} className="rounded border border-indigo-300 px-1.5 py-1 font-mono text-[10px] hover:bg-indigo-100" title={'Copiar {'+marker+'}'} aria-label={'Copiar marcador {'+marker+'}'} onClick={()=>void copy('{'+marker+'}')}><span aria-hidden="true">✓ </span>{'{'+marker+'}'}</button>)}</div>
 {suggestion.optional.length>0&&<div><span className="block text-[10px] font-semibold">Opcional, quando aplicável</span>{suggestion.optional.map(marker=><button key={marker} type="button" className="rounded border border-amber-300 px-1.5 py-1 font-mono text-[10px]" onClick={()=>void copy('{'+marker+'}')}>{'{'+marker+'}'}</button>)}</div>}
 <details><summary className="cursor-pointer font-semibold">Modelo sugerido e vigente</summary><p className="my-2 text-xs">{suggestion.guidance}</p>
 <pre className="max-w-[310px] whitespace-pre-wrap break-all rounded border p-2 text-[11px] select-text">{suggestion.template}</pre>
 <button type="button" className="rounded border px-2 py-1 my-2 text-xs font-semibold" onClick={()=>void copy(suggestion.template)}>Copiar modelo sugerido</button>
 <p className="font-semibold text-xs">{suggestion.source}</p><pre className="max-w-[310px] whitespace-pre-wrap break-all rounded border p-2 text-[11px] select-text">{suggestion.activeTemplate}</pre>
 <p className="text-[10px]">Marcadores vigentes: {suggestion.active.map(m=>'{'+m+'}').join(', ')||'Nenhum'}. Sugestões não alteram o catálogo nem publicam comentários.</p></details>
 <p className="text-[10px]" role="status">{feedback}</p>
 </div>;
}
