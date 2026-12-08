import React,{useEffect,useState} from 'react';
type InstallEvent=Event&{prompt:()=>Promise<unknown>;userChoice:Promise<{outcome:'accepted'|'dismissed'}>};
let pending:InstallEvent|null=null,installed=false;
const listeners=new Set<()=>void>();
const notify=()=>listeners.forEach(fn=>fn());
const standalone=()=>typeof window!=='undefined'&&(window.matchMedia('(display-mode: standalone)').matches||(navigator as Navigator&{standalone?:boolean}).standalone===true);
if(typeof window!=='undefined'){
 window.addEventListener('beforeinstallprompt',event=>{event.preventDefault();pending=event as InstallEvent;notify();});
 window.addEventListener('appinstalled',()=>{installed=true;pending=null;notify();});
}
export function InstallFlowtask(){
 const [,refresh]=useState(0);
 const [message,setMessage]=useState('');
 useEffect(()=>{const cb=()=>refresh(n=>n+1);listeners.add(cb);return ()=>{listeners.delete(cb);};},[]);
 const install=async()=>{
  const event=pending;
  if(!event){setMessage('No Chrome ou Edge, procure Instalar aplicativo no menu do navegador. No Safari do iPhone, use Compartilhar → Adicionar à Tela de Início.');return;}
  pending=null;notify();
  try{await event.prompt();const result=await event.userChoice;setMessage(result.outcome==='accepted'?'Instalação solicitada ao navegador.':'Instalação cancelada. Você pode tentar pelo menu do navegador.');}catch{setMessage('Não foi possível abrir a instalação. Use o menu do navegador.');}
 };
 return <section aria-label="Instalar FLOWTASK" className="mt-5 rounded-xl border border-neutral-700 bg-neutral-900/50 p-4 sm:p-5"><h2 className="text-base font-semibold text-white">FLOWTASK como aplicativo</h2><p className="mt-2 text-sm text-neutral-300">Instale o acesso ao mesmo sistema em uma janela independente. Continua exigindo autenticação e conexão para os dados compartilhados. Não é um instalador EXE nem habilita modo offline.</p>{installed||standalone()?<p className="mt-2 text-sm text-emerald-300">FLOWTASK em modo aplicativo.</p>:<button type="button" onClick={()=>void install()} className="mt-3 rounded-lg border border-emerald-400 bg-emerald-900 px-3 py-2 text-sm font-semibold text-white">{pending?'Instalar FLOWTASK':'Como instalar FLOWTASK'}</button>}{message&&<p role="status" className="mt-2 text-xs text-neutral-300">{message}</p>}</section>;
}
