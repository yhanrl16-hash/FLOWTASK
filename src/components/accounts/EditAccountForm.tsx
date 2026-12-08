import {SearchableSelect} from '../SearchableSelect';
import React from 'react';
import {ACCESS_ROLES,PROCESS_PERMISSIONS,INITIAL_ADMIN_EMAIL,selectableDepartments} from '../../services/accessPolicy';
import type {AccountProfile,Department} from '../../services/accessPolicy';

interface Props {
 editing:AccountProfile;
 departments:Department[];
 busy:boolean;
 onChange:(profile:AccountProfile)=>void;
 onSave:()=>void;
 onCancel:()=>void;
 reason?:string;
 onReasonChange?:(reason:string)=>void;
 protocol?:'0'|'1';
}

/** Editing is local until onSave; the service validates the full account again. */
export function EditAccountForm({editing,departments,busy,onChange,onSave,onCancel,reason,onReasonChange,protocol}:Props){
 const protectedAdmin=editing.email.toLowerCase()===INITIAL_ADMIN_EMAIL;
 const available=selectableDepartments(departments);
 const currentAvailable=available.some(d=>d.id===editing.departmentId);
 const permissions=editing.processPermissions??(editing.canEditProcesses?['edit']:[]);
 return <form className="ft-account-edit-form space-y-3 rounded-xl border border-blue-200 bg-blue-50 p-5" onSubmit={e=>{e.preventDefault();onSave();}}>
  <h2 className="font-bold">Editar {editing.email}</h2>
  <label className="block text-xs">Cargo<input maxLength={120} value={editing.jobTitle||''} onChange={e=>onChange({...editing,jobTitle:e.target.value})} className="mt-1 w-full rounded-lg border bg-white p-2 text-sm" placeholder="Ex.: Assistente Administrativo III"/></label>
  <label className="block text-xs">Departamento<SearchableSelect aria-label="Departamento do usuário" required disabled={busy} value={editing.departmentId} onChange={e=>{const department=available.find(d=>d.id===e.target.value);if(department)onChange({...editing,department:department.name,departmentId:department.id});}} className="mt-1 w-full rounded-lg border border-slate-300 bg-white p-2 text-sm"><option value="">Selecione um departamento</option>{!currentAvailable&&editing.departmentId&&<option value={editing.departmentId} disabled>{editing.department||'Departamento anterior'} (indisponível)</option>}{available.map(d=><option key={d.id} value={d.id}>{d.name}</option>)}</SearchableSelect><span className="block mt-1 text-xs">Departamentos ativos do catálogo de configurações.</span></label>
  {protectedAdmin&&<p className="ft-account-edit-notice rounded border p-2 text-xs">O departamento e o cargo podem ser alterados. O perfil de administrador, o e-mail, as permissões e a situação da conta permanecem protegidos.</p>}
  {!protectedAdmin&&<>
  <label className="block text-xs">Nome<input value={editing.name} onChange={e=>onChange({...editing,name:e.target.value})} required className="mt-1 w-full rounded-lg border border-slate-300 bg-white p-2 text-sm"/></label>
  <label className="block text-xs">Perfil<SearchableSelect value={editing.role} onChange={e=>onChange({...editing,role:e.target.value as AccountProfile['role']})} className="mt-1 w-full rounded-lg border border-slate-300 bg-white p-2 text-sm">{ACCESS_ROLES.map(r=><option key={r}>{r}</option>)}</SearchableSelect></label>
  <fieldset className="rounded-lg border p-3">
   <legend className="px-1 text-sm font-bold">Permissões individuais do processo</legend>
   <div className="grid gap-2 sm:grid-cols-2">{PROCESS_PERMISSIONS.map(p=><label key={p.id} className="flex items-center gap-2 text-sm">
    <input type="checkbox" checked={permissions.includes(p.id)} onChange={e=>onChange({...editing,processPermissions:(e.target.checked?[...permissions,p.id]:permissions.filter(id=>id!==p.id)) as AccountProfile['processPermissions']})}/>{p.label}
   </label>)}</div>
  </fieldset>
  <label className="flex gap-2 text-sm"><input type="checkbox" checked={editing.active} onChange={e=>onChange({...editing,active:e.target.checked})}/>Acesso ativo</label>
  </>}
  {onReasonChange&&<label className="block text-xs font-semibold">Justificativa obrigatória · Protocolo {protocol||'0'}<textarea required maxLength={500} value={reason||''} onChange={e=>onReasonChange(e.target.value)} className="mt-1 w-full rounded-lg border bg-white p-2 text-sm" rows={3}/><span className="ft-account-edit-hint block mt-1 font-normal">A edição é um rascunho até a publicação confirmada.</span></label>}
  <button type="submit" disabled={busy||!currentAvailable||(Boolean(onReasonChange)&&!reason?.trim())} className="rounded bg-blue-700 px-4 py-2 text-sm text-white">{onReasonChange?'Revisar e publicar':'Salvar alterações'}</button>
  <button type="button" disabled={busy} onClick={onCancel} className="ft-account-edit-cancel ml-3 text-sm">Cancelar</button>
 </form>;
}
