import {SearchableSelect} from '../SearchableSelect';
import React from 'react';
import type {AccountProfile,Department} from '../../services/accessPolicy';
import {ACCESS_ROLES,PROCESS_PERMISSIONS} from '../../services/accessPolicy';

export type InvitationMessage={link:string;message:string};
interface Props {
 name:string;email:string;role:AccountProfile['role'];department:string;jobTitle?:string;onJobTitleChange?:(value:string)=>void;
 permissions:string[];departments:Department[];busy:boolean;
 generatedInvite:InvitationMessage|null;
 onNameChange:(value:string)=>void;
 onEmailChange:(value:string)=>void;
 onRoleChange:(value:AccountProfile['role'])=>void;
 onDepartmentChange:(value:string)=>void;
 onPermissionsChange:(value:string[])=>void;
 onAuthorize:()=>void;onCopy:()=>void;onSend:()=>void;
}

/** Invite creation keeps the same fields and permissions; Firestore performs authorization. */
export function InviteUserForm(props:Props){
 const {name,email,role,department,permissions,departments,busy,generatedInvite}=props;
 return <form className="space-y-4 rounded-xl border bg-white p-5" onSubmit={e=>{e.preventDefault();props.onAuthorize();}}>
  <h2 className="font-bold text-blue-950">Autorizar novo usuário (plano gratuito)</h2>
  <p className="text-sm text-slate-600">Somente administradores podem autorizar novos usuários. O destinatário precisa entrar com o e-mail cadastrado.</p>
  <div className="grid gap-3 sm:grid-cols-2">
   <label className="text-xs">Nome<input value={name} onChange={e=>props.onNameChange(e.target.value)} required maxLength={120} className="mt-1 w-full rounded-lg border border-slate-300 bg-white p-2 text-sm"/></label>
   <label className="text-xs">E-mail de login<input type="email" value={email} onChange={e=>props.onEmailChange(e.target.value)} required className="mt-1 w-full rounded-lg border border-slate-300 bg-white p-2 text-sm"/></label>
   <label className="text-xs">Perfil<SearchableSelect value={role} onChange={e=>props.onRoleChange(e.target.value as AccountProfile['role'])} className="mt-1 w-full rounded-lg border border-slate-300 bg-white p-2 text-sm">{ACCESS_ROLES.map(r=><option key={r}>{r}</option>)}</SearchableSelect></label>
   <label className="text-xs">Departamento<SearchableSelect required value={department} onChange={e=>props.onDepartmentChange(e.target.value)} className="mt-1 w-full rounded-lg border border-slate-300 bg-white p-2 text-sm"><option value="">Selecione</option>{departments.filter(d=>d.active).map(d=><option key={d.id}>{d.name}</option>)}</SearchableSelect></label>
   <label className="text-xs">Cargo<input maxLength={120} value={props.jobTitle||''} onChange={e=>props.onJobTitleChange?.(e.target.value)} className="mt-1 w-full rounded-lg border bg-white p-2 text-sm"/></label>
  </div>
  <fieldset className="rounded-lg border p-3">
   <legend className="px-1 text-sm font-bold">Permissões individuais do processo</legend>
   <div className="grid gap-2 sm:grid-cols-2">{PROCESS_PERMISSIONS.map(p=><label key={p.id} className="flex items-center gap-2 text-sm"><input type="checkbox" checked={permissions.includes(p.id)} onChange={e=>props.onPermissionsChange(e.target.checked?[...permissions,p.id]:permissions.filter(id=>id!==p.id))}/>{p.label}</label>)}</div>
  </fieldset>
  <button type="submit" disabled={busy} className="rounded-lg bg-blue-700 px-4 py-2 text-sm font-bold text-white">Autorizar e gerar convite</button>
  {generatedInvite&&<div className="space-y-2 rounded-lg border border-emerald-200 bg-emerald-50 p-3">
   <p className="text-sm font-semibold text-emerald-900">Autorização criada — aguardando primeiro acesso</p>
   <textarea aria-label="Texto do convite" readOnly value={generatedInvite.message} rows={5} className="w-full rounded border bg-white p-2 text-sm"/>
   <button type="button" className="rounded bg-blue-700 px-3 py-2 text-sm text-white" onClick={props.onCopy}>Copiar mensagem</button>
   <button type="button" disabled={busy} className="ml-2 rounded bg-emerald-700 px-3 py-2 text-sm text-white disabled:opacity-60" onClick={props.onSend}>Enviar automaticamente pelo Gmail</button>
  </div>}
 </form>;
}
