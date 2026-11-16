import React,{useState} from 'react';
import {HoloGlobe} from './holograms/HoloGlobe';
import {strongUsernamePassword} from '../utils/usernameCredentials';

/** The Firebase rules deny data access until the backend clears the initial-password claim. */
export function UsernamePasswordChangeGate({onComplete,onLogout}:{
 onComplete:(newPassword:string)=>Promise<void>;onLogout:()=>Promise<void>;
}){
 const [password,setPassword]=useState('');
 const [confirm,setConfirm]=useState('');
 const [busy,setBusy]=useState(false);
 const [error,setError]=useState('');
 const update=async(e:React.FormEvent)=>{
  e.preventDefault();
  if(!strongUsernamePassword(password)){setError('Use 12 a 128 caracteres com letra maiúscula, minúscula, número e símbolo.');return;}
  if(password!==confirm){setError('As senhas não coincidem.');return;}
  setBusy(true);setError('');
  try{await onComplete(password);setPassword('');setConfirm('');}
  catch(e){setError(e instanceof Error?e.message:'Não foi possível alterar a senha.');}
  finally{setBusy(false);}
 };
 return <main className="relative isolate flex min-h-screen items-center justify-center overflow-hidden bg-[#102747] px-4 py-8">
  <div className="pointer-events-none absolute inset-0 z-0 flex items-center justify-center opacity-20" aria-hidden="true"><HoloGlobe size={520}/></div>
  <form className="relative z-10 w-full max-w-md space-y-4 rounded-xl bg-white p-6 shadow-xl" onSubmit={e=>void update(e)}>
   <h1 className="text-xl font-extrabold text-blue-950">Crie sua senha definitiva</h1>
   <p className="text-sm text-slate-700">Por segurança, o acesso aos processos permanece bloqueado até você trocar a senha temporária. Depois, entre novamente com seu usuário e a nova senha.</p>
   <label className="block text-sm font-semibold">Nova senha<input type="password" autoComplete="new-password" required minLength={12} maxLength={128} value={password} onChange={e=>setPassword(e.target.value)} className="mt-1 w-full rounded-lg border p-3"/></label>
   <label className="block text-sm font-semibold">Confirmar nova senha<input type="password" autoComplete="new-password" required minLength={12} maxLength={128} value={confirm} onChange={e=>setConfirm(e.target.value)} className="mt-1 w-full rounded-lg border p-3"/></label>
   <p className="text-xs text-slate-600">Mínimo de 12 caracteres, incluindo maiúscula, minúscula, número e símbolo. Não reutilize a senha temporária.</p>
   {error&&<p role="alert" className="rounded bg-rose-50 p-2 text-sm text-rose-800">{error}</p>}
   <button disabled={busy||!strongUsernamePassword(password)||password!==confirm} type="submit" className="w-full rounded-lg bg-blue-800 p-3 font-bold text-white disabled:opacity-50">Definir nova senha</button>
   <button disabled={busy} type="button" onClick={()=>void onLogout()} className="w-full rounded p-2 text-sm text-slate-600">Sair / trocar conta</button>
  </form>
 </main>;
}
