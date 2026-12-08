import React,{useState} from 'react';
import {departmentProtected} from '../../services/accessPolicy';
import type {AccountProfile,Department} from '../../services/accessPolicy';

interface Props {
 departments:Department[];
 users?:AccountProfile[];
 name:string;
 busy:boolean;
 onNameChange:(name:string)=>void;
 onCreate:()=>void;
 onToggle:(department:Department)=>void;
 onRename?:(department:Department,name:string)=>void;
 onDelete?:(department:Department)=>void;
}

/** Department controls remain administrator-only in the parent and Firestore rules. */
export function AccountDepartmentsSection({departments,name,busy,onNameChange,onCreate,onToggle,onRename,onDelete,users=[]}:Props){
 const [editing,setEditing]=useState<string|null>(null),[draft,setDraft]=useState('');
 return <section className="rounded-xl border bg-white p-5">
  <h2 className="font-bold text-blue-950">Departamentos</h2>
  <details className="my-3"><summary className="cursor-pointer text-sm font-semibold text-emerald-700">+ Novo departamento</summary><form className="my-3 flex gap-2" onSubmit={e=>{e.preventDefault();onCreate();}}>
   <input aria-label="Novo departamento" required maxLength={120} value={name} onChange={e=>onNameChange(e.target.value)} className="mt-1 w-full rounded-lg border border-slate-300 bg-white p-2 text-sm text-slate-900"/>
   <button type="submit" disabled={busy} className="rounded bg-blue-700 px-3 text-sm text-white">Adicionar</button>
  </form></details>
  {departments.filter(d=>!d.deletedAt).map(d=><div key={d.id} className="flex justify-between gap-2 border-b py-2 text-xs">
   <div><strong>{d.name}</strong><span className="ml-2 text-slate-500">{d.active?'Ativo':'Desativado'} · {users.filter(u=>u.departmentId===d.id&&u.active).length} ativos / {users.filter(u=>u.departmentId===d.id).length} usuários</span><details className="mt-1"><summary className="cursor-pointer text-slate-600">Integrantes</summary>{users.filter(u=>u.departmentId===d.id).map(u=><p key={u.id} className="py-1">{u.name} · {u.role}{!u.active?' (inativo)':''}</p>)}</details></div>
   {departmentProtected(d,users)?<span className="text-xs font-semibold text-slate-500">Departamento do administrador protegido</span>:<div className="flex flex-wrap items-start justify-end gap-2">
   {editing===d.id&&onRename?<form className="flex flex-wrap items-center gap-2" onSubmit={e=>{e.preventDefault();if(!draft.trim())return;onRename(d,draft);setEditing(null);}}><input aria-label={'Novo nome de '+d.name} maxLength={120} required value={draft} onChange={e=>setDraft(e.target.value)} className="rounded border bg-white p-2 text-slate-900"/><button type="submit" disabled={busy||!draft.trim()} className="rounded bg-blue-700 px-2 py-1 text-white">Salvar</button><button type="button" disabled={busy} onClick={()=>setEditing(null)}>Cancelar</button></form>:onRename&&<button type="button" aria-label={'Editar departamento '+d.name} disabled={busy} onClick={()=>{setEditing(d.id);setDraft(d.name);}} className="rounded border px-2 py-1 font-semibold">Editar</button>}
   <button type="button" disabled={busy} onClick={()=>onToggle(d)} className="rounded border px-2 py-1 text-blue-700">{d.active?'Desativar':'Reativar'}</button>
   {onDelete&&<button type="button" aria-label={'Excluir departamento '+d.name} disabled={busy||users.some(u=>u.departmentId===d.id)} title={users.some(u=>u.departmentId===d.id)?'Transfira os usuários vinculados antes de excluir':'Excluir do catálogo; preservar histórico'} onClick={()=>{if(window.confirm('Excluir o departamento '+d.name+' do catálogo? O histórico será preservado.'))onDelete(d);}} className="rounded border border-rose-400 px-2 py-1 font-semibold text-rose-700 disabled:opacity-50">Excluir</button>}
   </div>}
  </div>)}
 </section>;
}
