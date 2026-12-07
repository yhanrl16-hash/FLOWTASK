import React,{useEffect,useRef} from 'react';
import {Palette,X} from 'lucide-react';
import {createPortal} from 'react-dom';
import type {LayoutColors} from './LayoutThemeSettings';
type Props={value:LayoutColors;savedOpacity:number;dirty:boolean;notice:string;onChange:(patch:Partial<LayoutColors>)=>void;onApply:()=>void;onDiscard:()=>void;onResetPage?:()=>void};
export function CardTransparencyControl({value,savedOpacity,dirty,notice,onChange,onApply,onDiscard,onResetPage}:Props){
 const transparency=100-(value.cardOpacity??92);
 const rgb=[value.globeRed??34,value.globeGreen??197,value.globeBlue??94];
 const hex='#'+rgb.map(n=>Math.round(n).toString(16).padStart(2,'0')).join('');
 return <section aria-label="Paleta de aparência desta aba" className="ft-keep-white rounded-xl border border-slate-500 p-3 space-y-2 text-white" style={{background:'#172438'}}>
  <h2 className="flex items-center gap-2 font-bold"><Palette size={18}/> Transparência dos cards</h2>
  <p className="text-xs text-slate-200">Ajuste os fundos e a cor do globo somente nesta aba, sem modificar as demais páginas.</p>
  <label className="block"><span className="flex justify-between text-sm font-semibold">Transparência <output>{transparency}%</output></span>
   <input aria-label="Transparência dos cards" type="range" min={0} max={100} step={1} value={transparency} onChange={e=>onChange({cardOpacity:100-Number(e.target.value)})} className="w-full accent-cyan-400"/>
  </label>
  <div className="flex justify-between text-xs"><span>Opaco</span><span>Totalmente transparente</span></div>
  <div className="flex flex-wrap gap-2">{[0,25,50,75,100].map(n=><button type="button" key={n} aria-pressed={transparency===n} onClick={()=>onChange({cardOpacity:100-n})} className="rounded border border-slate-500 px-2 py-1 text-xs aria-pressed:bg-sky-800">{n}%</button>)}</div>
  <p className="text-xs">Salvo: {100-savedOpacity}% de transparência. Confira o contraste antes de aplicar.</p>
  <button type="button" onClick={()=>onChange({cardOpacity:92})} className="rounded border px-3 py-2 text-xs">Restaurar transparência padrão</button>
  <div className="border-t border-slate-500 pt-3 space-y-2">
   <h3 className="font-bold">Cor RGB do globo ambiente</h3>
   <label className="flex items-center gap-2 text-sm"><input aria-label="Selecionar cor do globo" type="color" value={hex} onChange={e=>{const h=e.target.value;onChange({globeRed:parseInt(h.slice(1,3),16),globeGreen:parseInt(h.slice(3,5),16),globeBlue:parseInt(h.slice(5,7),16)});}}/><output>{hex.toUpperCase()} · RGB({rgb.join(', ')})</output></label>
   {(['globeRed','globeGreen','globeBlue'] as const).map((key,i)=><label key={key} className="flex items-center gap-2 text-xs"><span className="w-5">{['R','G','B'][i]}</span><input aria-label={'Canal '+['R','G','B'][i]} className="flex-1" type="range" min={0} max={255} step={1} value={rgb[i]} onChange={e=>onChange({[key]:Number(e.target.value)})}/><input aria-label={'Valor '+['R','G','B'][i]} className="w-16 rounded border bg-slate-900 p-1" type="number" min={0} max={255} step={1} value={rgb[i]} onChange={e=>onChange({[key]:Math.max(0,Math.min(255,Math.round(Number(e.target.value)||0)))})}/></label>)}
   <button type="button" onClick={()=>onChange({globeRed:34,globeGreen:197,globeBlue:94})} className="rounded border px-3 py-2 text-xs">Restaurar verde original</button>
  </div>
  <div className="flex flex-wrap gap-2"><button type="button" disabled={!dirty} onClick={onApply} className="rounded bg-sky-700 px-3 py-2 text-sm font-bold disabled:opacity-50">Aplicar nesta aba</button><button type="button" disabled={!dirty} onClick={onDiscard} className="rounded border px-3 py-2 text-sm disabled:opacity-50">Descartar prévia</button></div>
  {onResetPage&&<button type="button" onClick={onResetPage} className="rounded border px-3 py-2 text-xs">Usar padrão global nesta aba</button>}
  {dirty&&<p className="text-xs">Aplicar salva apenas as alterações desta aba neste navegador.</p>}{notice&&<p role="status" className="text-xs">{notice}</p>}
 </section>;
}
export function CardTransparencyDialog({children,onClose}:{children:React.ReactNode;onClose:()=>void}){
 const ref=useRef<HTMLDialogElement>(null);
 useEffect(()=>{const el=ref.current;if(!el)return;const previous=document.activeElement instanceof HTMLElement?document.activeElement:null;el.show();return()=>{const restoreFocus=el.contains(document.activeElement)||document.activeElement===document.body;if(el.open)el.close();if(restoreFocus&&previous?.isConnected)previous.focus({preventScroll:true});};},[]);
 return createPortal(<dialog ref={ref} aria-label="Paleta de aparência" aria-modal={false} onCancel={e=>{e.preventDefault();onClose();}} onKeyDown={e=>{if(e.key==='Escape'){e.preventDefault();e.stopPropagation();onClose();}}} className="ft-card-transparency-dialog ft-keep-white fixed z-[120] m-0 overscroll-contain overflow-y-auto rounded-xl border border-slate-500 bg-slate-900 p-2 text-white shadow-xl">
  <div className="mb-2 flex items-center justify-between gap-2"><p className="text-xs text-slate-200">Role a página fora da paleta para conferir a prévia.</p><button type="button" aria-label="Fechar paleta" onClick={onClose} className="rounded border border-slate-500 p-1"><X size={18}/></button></div>{children}
 </dialog>,document.body);
}
