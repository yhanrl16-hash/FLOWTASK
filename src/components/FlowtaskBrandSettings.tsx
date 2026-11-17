import {WindowGlobe} from './holograms/WindowGlobe';
import React,{useEffect,useId,useRef,useState} from 'react';
import {clearBrandImage,prepareBrandImage,readBrandImage,saveBrandImage} from '../utils/brandImage';
import {FlowtaskBrandMark} from './FlowtaskBrandMark';

/** Appearance preference intentionally stays on this browser; never changes shared accounts or company branding. */
export function FlowtaskBrandSettings({onClose}:{onClose:()=>void}){
 const id=useId();
 const fileInput=useRef<HTMLInputElement>(null);
 const closeButton=useRef<HTMLButtonElement>(null);
 const [custom,setCustom]=useState(()=>Boolean(readBrandImage()));
 const [message,setMessage]=useState('');
 const [error,setError]=useState('');
 const [busy,setBusy]=useState(false);
 useEffect(()=>{
  const previous=document.activeElement as HTMLElement|null;
  closeButton.current?.focus();
  const escape=(event:KeyboardEvent)=>{if(event.key==='Escape'){event.preventDefault();onClose();}};
  window.addEventListener('keydown',escape);
  return ()=>{window.removeEventListener('keydown',escape);previous?.focus?.();};
 },[onClose]);
 const upload=async(file:File|undefined)=>{
  if(!file)return;
  setError('');setMessage('');setBusy(true);
  try{
   const png=await prepareBrandImage(file);
   saveBrandImage(png);
   setCustom(true);
   setMessage('Ícone atualizado neste navegador. Ele também aparece na tela de login deste dispositivo.');
  }catch(e){setError(e instanceof Error?e.message:'Não foi possível carregar a imagem.');}
  finally{
   setBusy(false);
   if(fileInput.current)fileInput.current.value='';
  }
 };
 const restore=()=>{
  setError('');setMessage('');
  try{clearBrandImage();setCustom(false);setMessage('Ícone padrão do FLOWTASK restaurado neste navegador.');}
  catch(e){setError(e instanceof Error?e.message:'Não foi possível restaurar o ícone.');}
 };
 return <div className="fixed inset-0 z-[100] flex items-center justify-center bg-slate-950/75 px-4 py-6" role="presentation">
  <section role="dialog" aria-modal="true" aria-labelledby="flowtask-brand-settings-title" aria-describedby="flowtask-brand-settings-description" className="ft-globe-shell max-h-[90vh] w-full max-w-md overflow-auto rounded-2xl bg-white p-5 shadow-2xl sm:p-6">
   <div className="mb-4 flex items-start justify-between gap-3">
    <div>
     <h2 id="flowtask-brand-settings-title" className="text-lg font-bold text-blue-950">Personalizar ícone do FLOWTASK</h2>
     <p id="flowtask-brand-settings-description" className="mt-1 text-sm text-slate-600">Selecione uma imagem do computador para usar no ícone da navegação e na tela de login deste navegador.</p>
    </div>
    <WindowGlobe/>
    <button ref={closeButton} type="button" disabled={busy} onClick={onClose} aria-label="Fechar personalização do ícone" className="shrink-0 rounded-lg border px-3 py-1.5 text-sm font-bold text-slate-700">×</button>
   </div>
   <div className="flex items-center gap-4 rounded-xl bg-[#102747] p-4 text-white">
    <FlowtaskBrandMark size="lg"/>
    <div><p className="font-bold">FLOWTASK</p><p className="text-xs text-slate-300">{custom?'Ícone personalizado':'Ícone original animado'}</p></div>
   </div>
   <input id={id} ref={fileInput} type="file" accept="image/png,image/jpeg,image/webp" disabled={busy}
    onChange={event=>void upload(event.target.files?.[0])} className="sr-only" aria-label="Selecionar ícone PNG JPG ou WebP do computador"/>
   <div className="mt-5 grid gap-2 sm:grid-cols-2">
    <button type="button" disabled={busy} onClick={()=>fileInput.current?.click()} className="rounded-lg bg-blue-700 px-4 py-2.5 text-sm font-semibold text-white disabled:opacity-50">
     {busy?'Carregando imagem…':'Selecionar imagem do PC'}
    </button>
    <button type="button" disabled={busy||!custom} onClick={restore} className="rounded-lg border border-slate-300 px-4 py-2.5 text-sm font-semibold text-slate-700 disabled:opacity-50">Restaurar ícone padrão</button>
   </div>
   <p className="mt-3 text-xs leading-5 text-slate-600">Aceita PNG, JPG ou WebP de até 5 MB. A imagem é reduzida automaticamente e armazenada somente neste navegador. Não é enviada ao Firebase nem compartilhada com outros computadores.</p>
   {message&&<p role="status" className="mt-3 rounded-lg bg-emerald-50 p-3 text-sm text-emerald-800">{message}</p>}
   {error&&<p role="alert" className="mt-3 rounded-lg bg-rose-50 p-3 text-sm text-rose-800">{error}</p>}
  </section>
 </div>;
}
