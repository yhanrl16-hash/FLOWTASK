import React from 'react';
import type {AccessInvitation} from '../../services/accessPolicy';

interface Props {
 invites:AccessInvitation[];
 busy:boolean;
 onToggle:(invite:AccessInvitation)=>void;
 onRemove:(invite:AccessInvitation)=>void;
}

/** Pending legacy invitations; secure-token revocation is handled by the server. */
export function AccountInvitationsSection({invites,busy,onToggle,onRemove}:Props){
 return <section className="rounded-xl border bg-white p-5">
  <h2 className="font-bold text-blue-950">Aguardando primeiro acesso</h2>
  {invites.filter(i=>!i.claimedUid).map(i=><div key={i.email} className="flex flex-wrap items-center justify-between gap-2 border-b py-3 text-xs">
   <span>{i.name} · {i.email}<span className="block text-slate-500">{i.role} · {i.department} · {i.jobTitle||'Cargo não informado'} · {i.active?'Autorizado':'Desativado'}</span></span>
   <div className="flex items-center gap-3">
    <button type="button" disabled={busy} className="text-blue-700" onClick={()=>onToggle(i)}>{i.active?'Desativar':'Reativar'}</button>
    <button type="button" disabled={busy} className="font-semibold text-rose-700 disabled:opacity-50" onClick={()=>onRemove(i)}>Excluir convite</button>
   </div>
  </div>)}
 </section>;
}
