import {SearchableSelect} from '../SearchableSelect';
import React from 'react';
import type {AccountProfile,Department} from '../../services/accessPolicy';
import {ACCESS_ROLES,PROCESS_PERMISSIONS} from '../../services/accessPolicy';
import type {AccessRequest} from '../../services/accountAccess';

interface Props {
 requests:AccessRequest[];
 departments:Department[];
 roles:Record<string,AccountProfile['role']>;
 departmentIds:Record<string,string>;
 jobTitles?:Record<string,string>;
 onJobTitleChange?:(uid:string,value:string)=>void;
 permissions:Record<string,NonNullable<AccountProfile['processPermissions']>>;
 onPermissionsChange:(uid:string,permissions:NonNullable<AccountProfile['processPermissions']>)=>void;
 currentUid:string;
 busy:boolean;
 onRoleChange:(uid:string,role:AccountProfile['role'])=>void;
 onDepartmentChange:(uid:string,id:string)=>void;
 onApprove:(request:AccessRequest)=>void;
 onReject:(request:AccessRequest)=>void;
 onRemove:(request:AccessRequest)=>void;
}

/** These are only controls; account authorization and deletion are rechecked server-side. */
export function AccessRequestsSection({requests,departments,roles,departmentIds,jobTitles,onJobTitleChange,permissions,onPermissionsChange,currentUid,busy,onRoleChange,onDepartmentChange,onApprove,onReject,onRemove}:Props){
 const pending=requests.filter(r=>r.status==='pending');
 const previous=requests.filter(r=>r.status!=='pending');
 return <>
  <section className="space-y-3 rounded-xl border border-amber-200 bg-amber-50 p-5">
   <h2 className="font-bold text-amber-950">Solicitações de primeiro acesso ({pending.length})</h2>
   <p className="text-sm text-amber-900">Usuários que criaram autenticação e confirmaram o e-mail aguardam sua aprovação. Nenhum acesso aos processos é concedido antes da autorização.</p>
   {pending.map(req=><div key={req.uid} className="space-y-3 rounded-lg border bg-white p-4">
    <p className="text-sm font-semibold">{req.name} · {req.email}</p>
    <div className="grid gap-3 sm:grid-cols-2">
     <label className="text-xs">Perfil<SearchableSelect className="mt-1 w-full rounded-lg border border-slate-300 bg-white p-2 text-sm" value={roles[req.uid]||'Visualização'} onChange={e=>onRoleChange(req.uid,e.target.value as AccountProfile['role'])}>{ACCESS_ROLES.map(role=><option key={role}>{role}</option>)}</SearchableSelect></label>
     <label className="text-xs">Departamento<SearchableSelect className="mt-1 w-full rounded-lg border border-slate-300 bg-white p-2 text-sm" value={departmentIds[req.uid]||''} onChange={e=>onDepartmentChange(req.uid,e.target.value)}><option value="">Selecione</option>{departments.filter(d=>d.active).map(d=><option key={d.id} value={d.id}>{d.name}</option>)}</SearchableSelect></label>
     <label className="text-xs">Cargo<input maxLength={120} value={jobTitles?.[req.uid]||''} onChange={e=>onJobTitleChange?.(req.uid,e.target.value)} className="mt-1 w-full rounded-lg border bg-white p-2 text-sm"/></label>
    </div>
    <fieldset className="rounded border p-3">
     <legend className="text-xs font-bold">Permissões individuais</legend>
     <div className="grid gap-2 sm:grid-cols-2">{PROCESS_PERMISSIONS.map(permission=>{
      const selected=permissions[req.uid]||[];
      return <label key={permission.id} className="flex items-center gap-2 text-xs">
       <input type="checkbox" checked={selected.includes(permission.id)} disabled={busy}
        onChange={event=>onPermissionsChange(req.uid,event.target.checked?[...selected,permission.id]:selected.filter(id=>id!==permission.id))}/>
       {permission.label}
      </label>;
     })}</div>
    </fieldset>
    <div className="flex flex-wrap gap-3">
     <button type="button" disabled={busy||!departmentIds[req.uid]} className="rounded-lg bg-emerald-700 px-4 py-2 text-xs font-bold text-white disabled:opacity-50" onClick={()=>onApprove(req)}>Aprovar acesso</button>
     <button type="button" disabled={busy} className="rounded-lg border border-rose-300 px-4 py-2 text-xs font-bold text-rose-700" onClick={()=>onReject(req)}>Recusar</button>
     <button type="button" disabled={busy||req.uid===currentUid} className="rounded-lg border border-rose-400 px-4 py-2 text-xs font-bold text-rose-700 disabled:opacity-50" onClick={()=>onRemove(req)}>Excluir solicitação e acesso Firebase</button>
    </div>
   </div>)}
   {!pending.length&&<p className="text-sm text-slate-600">Nenhuma solicitação pendente.</p>}
  </section>
  {!!previous.length&&<section className="space-y-3 rounded-xl border bg-white p-5">
   <h2 className="font-bold text-blue-950">Solicitações anteriores</h2>
   <p className="text-xs text-slate-600">Registros já aprovados ou recusados. Quando houver um usuário cadastrado, exclua primeiro o cadastro em Usuários.</p>
   {previous.map(req=><div key={req.uid} className="flex flex-wrap items-center justify-between gap-3 border-b py-2 text-xs">
    <span>{req.name} · {req.email} · {req.status==='approved'?'Aprovada':'Recusada'}</span>
    <button type="button" disabled={busy||req.uid===currentUid} className="font-semibold text-rose-700 disabled:opacity-50" onClick={()=>onRemove(req)}>Excluir solicitação</button>
   </div>)}
  </section>}
 </>;
}
