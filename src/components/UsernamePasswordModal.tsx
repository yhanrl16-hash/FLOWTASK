import React,{useState} from 'react';
import {changeOwnUsernamePassword} from '../services/accountAccess';
import {strongUsernamePassword} from '../utils/usernameCredentials';

/** Firebase reauthenticates using the current password; never store credentials locally. */
export function UsernamePasswordModal({onClose}:{onClose:()=>void}){
 const [current,setCurrent]=useState('');
 const [newPassword,setNewPassword]=useState('');
 const [confirmation,setConfirmation]=useState('');
 const [busy,setBusy]=useState(false);
 const [error,setError]=useState('');
 const [changed,setChanged]=useState(false);
 const submit=async(e:React.FormEvent)=>{
  e.preventDefault();
  if(!strongUsernamePassword(newPassword)||newPassword!==confirmation){setError('Confira a nova senha e a confirmação.');return;}
  setBusy(true);setError('');
  try{
   await changeOwnUsernamePassword(current,newPassword);
   setCurrent('');setNewPassword('');setConfirmation('');setChanged(true);
  }catch(e){setError(e instanceof Error?e.message:'Não foi possível alterar a senha.');}
  finally{setBusy(false);}
 };
 return <div className="fixed inset-0 z-[150] flex items-center justify-center bg-slate-950/80 p-4">
  <section role="dialog" aria-modal="true" aria-labelledby="change-login-password-title" className="w-full max-w-md space-y-3 rounded-xl bg-white p-5 shadow-2xl">
   <h2 id="change-login-password-title" className="text-lg font-extrabold text-blue-950">Alterar minha senha</h2>
   {changed?<p role="status" className="rounded bg-emerald-50 p-3 text-sm text-emerald-800">Senha alterada no Firebase Authentication. Use-a no próximo acesso.</p>:<form onSubmit={e=>void submit(e)} className="space-y-3">
    <label className="block text-sm">Senha atual<input required type="password" autoComplete="current-password" value={current} onChange={e=>setCurrent(e.target.value)} className="mt-1 w-full rounded border p-2"/></label>
    <label className="block text-sm">Nova senha<input required type="password" autoComplete="new-password" minLength={12} maxLength={128} value={newPassword} onChange={e=>setNewPassword(e.target.value)} className="mt-1 w-full rounded border p-2"/></label>
    <label className="block text-sm">Confirme a nova senha<input required type="password" autoComplete="new-password" value={confirmation} onChange={e=>setConfirmation(e.target.value)} className="mt-1 w-full rounded border p-2"/></label>
    <p className="text-xs text-slate-600">Use pelo menos 12 caracteres com letras maiúsculas, minúsculas, número e símbolo.</p>
    {error&&<p role="alert" className="text-sm text-rose-700">{error}</p>}
    <button disabled={busy||!strongUsernamePassword(newPassword)||newPassword!==confirmation} className="rounded bg-blue-800 px-4 py-2 text-sm font-bold text-white disabled:opacity-50">Atualizar senha</button>
   </form>}
   <button type="button" disabled={busy} onClick={onClose} className="rounded border px-4 py-2 text-sm text-slate-700">Fechar</button>
  </section>
 </div>;
}
