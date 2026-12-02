import React from 'react';
import {INITIAL_ADMIN_EMAIL} from '../../services/accessPolicy';
import type {AccountProfile,Department} from '../../services/accessPolicy';

interface Props {
 departments:Department[];
 users?:AccountProfile[];
 name:string;
 busy:boolean;
 onNameChange:(name:string)=>void;
 onCreate:()=>void;
 onToggle:(department:Department)=>void;
}

/** Department controls remain administrator-only in the parent and Firestore rules. */
export function AccountDepartmentsSection({departments,name,busy,onNameChange,onCreate,onToggle,users=[]}:Props){
 return <section className="rounded-xl border bg-white p-5">
  <h2 className="font-bold text-blue-950">Departamentos</h2>
  <details className="my-3"><summary className="cursor-pointer text-sm font-semibold text-emerald-700">+ Novo departamento</summary><form className="my-3 flex gap-2" onSubmit={e=>{e.preventDefault();onCreate();}}>
   <input aria-label="Novo departamento" required value={name} onChange={e=>onNameChange(e.target.value)} className="mt-1 w-full rounded-lg border border-slate-300 bg-white p-2 text-sm text-slate-900"/>
   <button type="submit" disabled={busy} className="rounded bg-blue-700 px-3 text-sm text-white">Adicionar</button>
  </form></details>
  {departments.map(d=><div key={d.id} className="flex justify-between gap-2 border-b py-2 text-xs">
   <div><strong>{d.name}</strong><span className="ml-2 text-slate-500">{d.active?'Ativo':'Desativado'} · {users.filter(u=>u.departmentId===d.id&&u.active).length} ativos / {users.filter(u=>u.departmentId===d.id).length} usuários</span><details className="mt-1"><summary className="cursor-pointer text-slate-600">Integrantes</summary>{users.filter(u=>u.departmentId===d.id).map(u=><p key={u.id} className="py-1">{u.name} · {u.role}{!u.active?' (inativo)':''}</p>)}</details></div>
   {users.some(u=>u.email.toLowerCase()===INITIAL_ADMIN_EMAIL&&u.departmentId===d.id)?<span className="text-xs font-semibold text-slate-500">Departamento do administrador protegido</span>:d.id!=='initial-0'&&<button type="button" disabled={busy} onClick={()=>onToggle(d)} className="text-blue-700">{d.active?'Desativar':'Reativar'}</button>}
  </div>)}
 </section>;
}
