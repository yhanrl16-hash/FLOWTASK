import React from 'react';
import {Settings} from 'lucide-react';
import type {AccountProfile} from '../../services/accessPolicy';
import {INITIAL_ADMIN_EMAIL} from '../../services/accessPolicy';
import {usernameFromAuthEmail} from '../../utils/usernameCredentials';

interface Props {
 users:AccountProfile[];
 currentUid:string;
 busy:boolean;
 onEdit:(user:AccountProfile)=>void;
 onPermissions:(user:AccountProfile)=>void;
 onRemove:(user:AccountProfile)=>void;
 onResetUsername:(user:AccountProfile)=>void;
}

/** Presentational list only. Authorization is enforced by AccountManagementView and Firebase. */
export function AccountUsersTable({users,currentUid,busy,onEdit,onPermissions,onRemove,onResetUsername}:Props){
 return <section className="rounded-xl border bg-white p-5">
  <h2 className="mb-3 font-bold text-blue-950">Usuários ativos e desativados</h2>
  <p className="mb-3 text-xs text-slate-600">Use a engrenagem ao lado de cada usuário para configurar suas permissões individuais. O administrador pode editar ou remover cadastros, convites e solicitações pendentes. A exclusão de uma conta também solicita a remoção da identidade no Firebase Authentication. O administrador principal e a conta em uso são protegidos.</p>
  <div className="overflow-x-auto"><table className="w-full text-left text-xs">
   <thead className="bg-slate-100"><tr>{['Usuário','Perfil','Departamento','Situação','Ações'].map(t=><th scope="col" key={t} className="p-2">{t}</th>)}</tr></thead>
   <tbody>{users.map(user=>{
    const protectedAdmin=user.email.toLowerCase()===INITIAL_ADMIN_EMAIL;
    return <tr key={user.id} className="border-b">
     <td className="p-2"><div className="flex items-center gap-2"><span className="font-semibold">{user.name}</span><button type="button" disabled={busy} onClick={()=>onPermissions(user)} aria-label={'Configurar permissões de '+user.name} title="Configurar permissões" className="inline-flex shrink-0 items-center justify-center rounded-md border border-slate-300 p-1.5 text-slate-600 hover:text-blue-700 disabled:opacity-50"><Settings className="h-4 w-4" aria-hidden="true"/></button></div><span className="block text-slate-500">{usernameFromAuthEmail(user.email)?'Usuário: '+usernameFromAuthEmail(user.email):user.email}</span></td>
     <td className="p-2">{user.role}</td><td className="p-2">{user.department}</td>
     <td className="p-2">{user.active?'Ativo':'Desativado'}</td>
     <td className="p-2">{protectedAdmin?<span>Administrador inicial protegido</span>:<button type="button" disabled={busy} className="font-semibold text-blue-700" onClick={()=>onEdit(user)}>Editar cadastro</button>}
      {!protectedAdmin&&user.id!==currentUid&&<button type="button" disabled={busy} className="ml-3 font-semibold text-rose-700" onClick={()=>onRemove(user)}>Excluir usuário</button>}
      {usernameFromAuthEmail(user.email)&&user.id!==currentUid&&<button type="button" disabled={busy} className="ml-3 font-semibold text-amber-800" onClick={()=>onResetUsername(user)}>Redefinir senha</button>}
     </td>
    </tr>;
   })}</tbody>
  </table></div>
 </section>;
}
