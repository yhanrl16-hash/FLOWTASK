import React,{useState} from 'react';
import type {AccountProfile} from '../../services/accessPolicy';
import {INITIAL_ADMIN_EMAIL} from '../../services/accessPolicy';
import {usernameFromAuthEmail} from '../../utils/usernameCredentials';

interface Props {
 users:AccountProfile[];
 currentUid:string;
 busy:boolean;
 onEdit:(user:AccountProfile)=>void;
 onRemove:(user:AccountProfile)=>void;
 onResetUsername:(user:AccountProfile)=>void;
}

/** Presentational list only. Authorization is enforced by AccountManagementView and Firebase. */
export function AccountUsersTable({users,currentUid,busy,onEdit,onRemove,onResetUsername}:Props){
 const [search,setSearch]=useState(''),[status,setStatus]=useState('all'),[dept,setDept]=useState('');
 const visible=users.filter(u=>(status==='all'||u.active===(status==='active'))&&(!dept||u.departmentId===dept)&&[u.name,u.email,u.department,u.role,u.jobTitle||''].join(' ').toLocaleLowerCase('pt-BR').includes(search.trim().toLocaleLowerCase('pt-BR')));
 const options=[...new Map(users.map(u=>[u.departmentId,u.department])).entries()];
 return <section className="rounded-xl border bg-white p-5">
  <div className="mb-3 flex flex-wrap justify-between gap-2"><h2 className="font-bold text-blue-950">Usuários</h2><span className="text-xs text-slate-500">{visible.length} de {users.length} contas</span></div>
  <div className="mb-3 grid gap-2 sm:grid-cols-3"><input aria-label="Pesquisar usuário" placeholder="Pesquisar usuário..." value={search} onChange={e=>setSearch(e.target.value)} className="rounded border p-2 text-sm"/><select aria-label="Filtrar departamento" value={dept} onChange={e=>setDept(e.target.value)} className="rounded border p-2 text-sm"><option value="">Todos os departamentos</option>{options.map(([id,name])=><option key={id} value={id}>{name}</option>)}</select><select aria-label="Filtrar situação" value={status} onChange={e=>setStatus(e.target.value)} className="rounded border p-2 text-sm"><option value="all">Todas as situações</option><option value="active">Ativos</option><option value="inactive">Desativados</option></select></div>
  <div className="overflow-x-auto"><table className="w-full text-left text-xs">
   <thead className="bg-slate-100"><tr>{['Usuário','Departamento / Cargo','Perfil','Situação','Ações'].map(t=><th scope="col" key={t} className="p-2">{t}</th>)}</tr></thead>
   <tbody>{visible.length===0&&<tr><td colSpan={5} className="p-4 text-center text-slate-500">Nenhum usuário encontrado.</td></tr>}{visible.map(user=>{
    const protectedAdmin=user.email.toLowerCase()===INITIAL_ADMIN_EMAIL;
    return <tr key={user.id} className="border-b">
     <td className="p-2">{user.name}<span className="block text-slate-500">{usernameFromAuthEmail(user.email)?'Usuário: '+usernameFromAuthEmail(user.email):user.email}</span></td>
     <td className="p-2">{user.department}<span className="block text-slate-500">{user.jobTitle||'Cargo não definido'}</span></td><td className="p-2">{user.role}</td>
     <td className="p-2">{user.active?'Ativo':'Desativado'}</td>
     <td className="p-2"><details><summary className="cursor-pointer font-semibold" aria-label={'Ações de '+user.name}>•••</summary><div className="mt-2 flex flex-col items-start gap-2">{protectedAdmin?<><span>Administrador inicial protegido</span><button type="button" disabled={busy} className="text-blue-700" onClick={()=>onEdit(user)}>Editar cargo e departamento</button></>:<button type="button" disabled={busy} className="font-semibold text-blue-700" onClick={()=>onEdit(user)}>Editar nome e acesso</button>}
      {!protectedAdmin&&user.id!==currentUid&&<button type="button" disabled={busy} className="ml-3 font-semibold text-rose-700" onClick={()=>onRemove(user)}>Excluir usuário</button>}
      {usernameFromAuthEmail(user.email)&&user.id!==currentUid&&<button type="button" disabled={busy} className="ml-3 font-semibold text-amber-800" onClick={()=>onResetUsername(user)}>Redefinir senha</button>}
     </div></details></td>
    </tr>;
   })}</tbody>
  </table></div>
 </section>;
}
