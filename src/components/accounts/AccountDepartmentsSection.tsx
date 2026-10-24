import React from 'react';
import type {Department} from '../../services/accessPolicy';

interface Props {
 departments:Department[];
 name:string;
 busy:boolean;
 onNameChange:(name:string)=>void;
 onCreate:()=>void;
 onToggle:(department:Department)=>void;
}

/** Department controls remain administrator-only in the parent and Firestore rules. */
export function AccountDepartmentsSection({departments,name,busy,onNameChange,onCreate,onToggle}:Props){
 return <section className="rounded-xl border bg-white p-5">
  <h2 className="font-bold text-blue-950">Departamentos</h2>
  <form className="my-3 flex gap-2" onSubmit={e=>{e.preventDefault();onCreate();}}>
   <input aria-label="Novo departamento" required value={name} onChange={e=>onNameChange(e.target.value)} className="mt-1 w-full rounded-lg border border-slate-300 bg-white p-2 text-sm text-slate-900"/>
   <button type="submit" disabled={busy} className="rounded bg-blue-700 px-3 text-sm text-white">Adicionar</button>
  </form>
  {departments.map(d=><div key={d.id} className="flex justify-between gap-2 border-b py-2 text-xs">
   <span>{d.name} · {d.active?'Ativo':'Desativado'}</span>
   {d.id!=='initial-0'&&<button type="button" disabled={busy} onClick={()=>onToggle(d)} className="text-blue-700">{d.active?'Desativar':'Reativar'}</button>}
  </div>)}
 </section>;
}
