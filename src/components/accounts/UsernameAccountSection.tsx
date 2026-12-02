import {SearchableSelect} from '../SearchableSelect';
import React,{useState} from 'react';
import {ACCESS_ROLES,PROCESS_PERMISSIONS} from '../../services/accessPolicy';
import type {AccountProfile,Department} from '../../services/accessPolicy';
import type {UsernameAccountInput,UsernameCredentials} from '../../services/accountAccess';
import {validUsername,normalizeUsername} from '../../utils/usernameCredentials';

interface Props{
 departments:Department[];
 busy:boolean;
 credentials:UsernameCredentials|null;
 onCreate:(input:UsernameAccountInput)=>void;
 onDismiss:()=>void;
}

/** No password is captured or stored in this component; the backend generates it. */
export function UsernameAccountSection({departments,busy,credentials,onCreate,onDismiss}:Props){
 const [username,setUsername]=useState('');
 const [name,setName]=useState('');
 const [role,setRole]=useState<AccountProfile['role']>('Responsável');
 const [departmentId,setDepartmentId]=useState('');
 const [jobTitle,setJobTitle]=useState('');
 const [processPermissions,setProcessPermissions]=useState<string[]>([]);
 const normalized=normalizeUsername(username);
 return <section className="space-y-4 rounded-xl border border-blue-200 bg-white p-5" aria-label="Criar usuário sem e-mail">
  <h2 className="font-bold text-blue-950">Criar acesso com usuário e senha (sem e-mail)</h2>
  <p className="text-sm text-slate-700">O administrador cria a identidade no Firebase, recebe uma senha provisória que aparece apenas uma vez e a entrega por canal seguro. O usuário deverá trocá-la ao entrar. Não há redefinição por e-mail.</p>
  <form className="space-y-3" onSubmit={e=>{
   e.preventDefault();
   if(!validUsername(normalized))return;
   onCreate({username:normalized,name:name.trim(),role,departmentId,jobTitle:jobTitle.trim(),processPermissions:processPermissions as AccountProfile['processPermissions']});
  }}>
   <div className="grid gap-3 sm:grid-cols-2">
    <label className="text-sm">Nome completo<input required maxLength={120} value={name} onChange={e=>setName(e.target.value)} className="mt-1 w-full rounded border p-2"/></label>
    <label className="text-sm">Nome de usuário<input required minLength={4} maxLength={32} autoComplete="off" value={username} onChange={e=>setUsername(e.target.value)} placeholder="ex.: joao_silva" className="mt-1 w-full rounded border p-2"/><span className="text-xs text-slate-500">4 a 32 caracteres: letras sem acento, números, _ e -. Comece por uma letra.</span></label>
    <label className="text-sm">Perfil<SearchableSelect value={role} onChange={e=>setRole(e.target.value as AccountProfile['role'])} className="mt-1 w-full rounded border p-2">{ACCESS_ROLES.filter(r=>r!=='Administrador').map(r=><option key={r}>{r}</option>)}</SearchableSelect></label>
    <label className="text-sm">Departamento<SearchableSelect required value={departmentId} onChange={e=>setDepartmentId(e.target.value)} className="mt-1 w-full rounded border p-2"><option value="">Selecione</option>{departments.filter(d=>d.active).map(d=><option key={d.id} value={d.id}>{d.name}</option>)}</SearchableSelect></label>
    <label className="text-sm">Cargo<input maxLength={120} value={jobTitle} onChange={e=>setJobTitle(e.target.value)} className="mt-1 w-full rounded border p-2"/></label>
   </div>
   <fieldset className="rounded border p-3"><legend className="text-sm font-bold">Permissões individuais</legend><div className="grid gap-2 sm:grid-cols-2">{PROCESS_PERMISSIONS.map(p=><label key={p.id} className="flex gap-2 text-sm"><input type="checkbox" checked={processPermissions.includes(p.id)} onChange={e=>setProcessPermissions(old=>e.target.checked?[...old,p.id]:old.filter(id=>id!==p.id))}/>{p.label}</label>)}</div></fieldset>
   <button type="submit" disabled={busy||!validUsername(normalized)||!name.trim()||!departmentId} className="rounded bg-blue-800 px-4 py-3 text-sm font-bold text-white disabled:opacity-50">Criar usuário e gerar senha provisória</button>
  </form>
  {credentials&&<div role="status" className="space-y-2 rounded-lg border-2 border-amber-400 bg-amber-50 p-4">
   <p className="text-sm font-bold text-amber-950">Credenciais provisórias — exibição única</p>
   <p className="break-all text-sm">Usuário: <strong>{credentials.username}</strong></p>
   <p className="break-all font-mono text-sm">Senha provisória: <strong>{credentials.temporaryPassword}</strong></p>
   <p className="text-xs text-amber-900">Copie e entregue por canal seguro. Não fotografe, não inclua em logs ou documentos e não a compartilhe publicamente.</p>
   <button type="button" onClick={()=>void navigator.clipboard.writeText(`FLOWTASK\nUsuário: ${credentials.username}\nSenha provisória: ${credentials.temporaryPassword}\nTroque a senha ao entrar.`)} className="rounded bg-blue-800 px-3 py-2 text-xs font-bold text-white">Copiar credenciais</button>
   <button type="button" onClick={onDismiss} className="ml-2 rounded border px-3 py-2 text-xs">Ocultar senha</button>
  </div>}
 </section>;
}
