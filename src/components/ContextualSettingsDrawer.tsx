import {WindowGlobe} from './holograms/WindowGlobe';
import React, {useEffect,useRef} from 'react';
import {createPortal} from 'react-dom';
import {X} from 'lucide-react';

interface ContextualSettingsDrawerProps {
 title:string;
 onClose:()=>void;
 children:React.ReactNode;
}

/** The settings editor is mounted once, in an overlay without changing the current view.
 * The underlying original editor still owns its own persistence and permission checks. */
export function ContextualSettingsDrawer({title,onClose,children}:ContextualSettingsDrawerProps){
 const closeRef=useRef<HTMLButtonElement>(null);
 const onCloseRef=useRef(onClose);
 onCloseRef.current=onClose;
 useEffect(()=>{
  const previous=document.activeElement instanceof HTMLElement?document.activeElement:null;
  const onEscape=(event:KeyboardEvent)=>{if(event.key==='Escape'){event.stopPropagation();onCloseRef.current();}};
  document.addEventListener('keydown',onEscape);
  closeRef.current?.focus();
  return()=>{document.removeEventListener('keydown',onEscape);previous?.focus();};
 },[]);
 return createPortal(
  <div className="ft-contextual-settings-overlay fixed inset-0 z-[110] flex justify-end bg-slate-950/65"
   role="presentation">
   <button type="button" aria-label="Fechar configurações desta aba" tabIndex={-1}
    className="absolute inset-0 cursor-default" onClick={onClose}/>
   <aside role="dialog" aria-modal="true" aria-labelledby="ft-contextual-settings-title"
    className="ft-globe-shell relative flex h-full w-full max-w-[920px] flex-col overflow-hidden border-l border-cyan-400/40 bg-slate-900 shadow-2xl">
    <header className="flex shrink-0 items-start justify-between gap-4 border-b border-cyan-400/30 bg-slate-950 p-4 sm:px-6">
     <div>
      <p className="text-xs font-bold uppercase tracking-wide text-cyan-300">Configurações desta aba</p>
      <h2 id="ft-contextual-settings-title" className="mt-1 text-lg font-extrabold text-white">{title}</h2>
      <p className="mt-1 text-xs text-slate-300">Edite as opções aqui sem sair da aba atual.</p>
     </div>
     <WindowGlobe/>
     <button ref={closeRef} type="button" onClick={onClose} aria-label="Fechar painel de configurações"
      className="rounded-lg border border-slate-500 p-2 text-white hover:bg-slate-800 focus-visible:outline focus-visible:outline-2 focus-visible:outline-cyan-300">
      <X aria-hidden="true" className="h-5 w-5"/>
     </button>
    </header>
    <div className="ft-contextual-settings-content flex-1 overflow-y-auto overscroll-contain p-4 sm:p-6">
     {children}
    </div>
   </aside>
  </div>,document.body
 );
}
