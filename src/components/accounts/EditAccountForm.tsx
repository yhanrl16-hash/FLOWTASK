import {SearchableSelect} from '../SearchableSelect';
import React from 'react';
import {ACCESS_ROLES} from '../../services/accessPolicy';
import type {AccountProfile,Department} from '../../services/accessPolicy';

interface Props {
 editing:AccountProfile;
 departments:Department[];
 busy:boolean;
 onChange:(profile:AccountProfile)=>void;
 onSave:()=>void;
 onCancel:()=>void;
}

/** Editing is local until onSave; the service validates the full account again. */
export function EditAccountForm({editing,departments,busy,onChange,onSave,onCancel}:Props){
 return <form className="ft-account-edit-form space-y-3 rounded-xl border border-blue-200 bg-blue-50 p-5" onSubmit={e=>{e.preventDefault();onSave();}}>
  <h2 className="font-bold">Editar {editing.email}</h2>
  <label className="block text-xs">Nome<input value={editing.name} onChange={e=>onChange({...editing,name:e.target.value})} required className="mt-1 w-full rounded-lg border border-slate-300 bg-white p-2 text-sm"/></label>
  <label className="block text-xs">Perfil<SearchableSelect value={editing.role} onChange={e=>onChange({...editing,role:e.target.value as AccountProfile['role']})} className="mt-1 w-full rounded-lg border border-slate-300 bg-white p-2 text-sm">{ACCESS_ROLES.map(r=><option key={r}>{r}</option>)}</SearchableSelect></label>
  <label className="block text-xs">Departamento<SearchableSelect value={editing.department} onChange={e=>onChange({...editing,department:e.target.value})} className="mt-1 w-full rounded-lg border border-slate-300 bg-white p-2 text-sm">{departments.filter(d=>d.active).map(d=><option key={d.id}>{d.name}</option>)}</SearchableSelect></label>
  <label className="flex gap-2 text-sm"><input type="checkbox" checked={editing.active} onChange={e=>onChange({...editing,active:e.target.checked})}/>Acesso ativo</label>
  <button type="submit" disabled={busy} className="rounded bg-blue-700 px-4 py-2 text-sm text-white">Salvar alterações</button>
  <button type="button" disabled={busy} onClick={onCancel} className="ml-3 text-sm">Cancelar</button>
 </form>;
}
