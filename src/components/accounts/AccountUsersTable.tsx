import React,{useState} from 'react';
import type {AccountProfile} from '../../services/accessPolicy';
import type {WorkflowParticipant} from '../../utils/workflowParticipants';
import {INITIAL_ADMIN_EMAIL} from '../../services/accessPolicy';
import {usernameFromAuthEmail} from '../../utils/usernameCredentials';

interface Props {
 users:AccountProfile[];
 participants?:WorkflowParticipant[];
 onEditParticipant?:(person:WorkflowParticipant)=>void;
 onToggleParticipant?:(person:WorkflowParticipant)=>void;
 onRemoveParticipant?:(person:WorkflowParticipant)=>void;
 currentUid:string;
 busy:boolean;
 onEdit:(user:AccountProfile)=>void;
 onRemove:(user:AccountProfile)=>void;
 onResetUsername:(user:AccountProfile)=>void;
}

/** Presentational list only. Authorization is enforced by AccountManagementView and Firebase. */
export function AccountUsersTable({users,participants=[],currentUid,busy,onEdit,onRemove,onResetUsername,onEditParticipant,onToggleParticipant,onRemoveParticipant}:Props){
 const [search,setSearch]=useState(''),[status,setStatus]=useState('all'),[dept,setDept]=useState('');
 const [access,setAccess]=useState('all');
 const availableParticipants=participants.filter(p=>!p.deletedAt);
 const linked=(uid:string)=>availableParticipants.filter(p=>p.linkedUserId===uid);
 const independent=availableParticipants.filter(p=>!users.some(u=>u.id===p.linkedUserId));
 const matches=(name:string,department:string,active:boolean,extra:string)=> (status==='all'||active===(status==='active'))&&(!dept||department===dept)&&[name,department,extra].join(' ').toLocaleLowerCase('pt-BR').includes(search.trim().toLocaleLowerCase('pt-BR'));
 const visible=users.filter(u=>access!=='without'&&matches(u.name,u.department,u.active,[u.email,u.role,u.jobTitle||'',...linked(u.id).map(p=>[p.name,p.jobTitle,p.department].join(' '))].join(' ')));
 const visibleParticipants=independent.filter(p=>access!=='with'&&matches(p.name,p.department,p.active,[p.jobTitle,'Sem login',p.linkedUserId].join(' ')));
 const options=[...new Set([...users.map(u=>u.department),...availableParticipants.map(p=>p.department)].filter(Boolean))].sort((a,b)=>a.localeCompare(b,'pt-BR'));
 return <section className="rounded-xl border bg-white p-5">
  <div className="mb-3 flex flex-wrap justify-between gap-2"><h2 className="font-bold text-blue-950">Usuários</h2><span className="text-xs text-slate-500">{visible.length+visibleParticipants.length} de {users.length+independent.length} pessoas</span></div>
  <div className="mb-3 grid gap-2 sm:grid-cols-4"><input aria-label="Pesquisar usuário" placeholder="Pesquisar usuário..." value={search} onChange={e=>setSearch(e.target.value)} className="rounded border p-2 text-sm"/><select aria-label="Filtrar departamento" value={dept} onChange={e=>setDept(e.target.value)} className="rounded border p-2 text-sm"><option value="">Todos os departamentos</option>{options.map(name=><option key={name} value={name}>{name}</option>)}</select><select aria-label="Filtrar situação" value={status} onChange={e=>setStatus(e.target.value)} className="rounded border p-2 text-sm"><option value="all">Todas as situações</option><option value="active">Ativos</option><option value="inactive">Desativados</option></select><select aria-label="Filtrar tipo de acesso" value={access} onChange={e=>setAccess(e.target.value)} className="rounded border p-2 text-sm"><option value="all">Todos os tipos de acesso</option><option value="with">Com login</option><option value="without">Sem login</option></select></div>
  <div className="overflow-x-auto"><table className="w-full text-left text-xs">
   <thead className="bg-slate-100"><tr>{['Usuário','Departamento / Cargo','Perfil','Situação','Ações'].map(t=><th scope="col" key={t} className="p-2">{t}</th>)}</tr></thead>
   <tbody>{visible.length===0&&visibleParticipants.length===0&&<tr><td colSpan={5} className="p-4 text-center text-slate-500">Nenhum usuário encontrado.</td></tr>}{visible.map(user=>{
    const protectedAdmin=user.email.toLowerCase()===INITIAL_ADMIN_EMAIL;
    return <tr key={user.id} className="border-b">
     <td className="p-2">{user.name}<span className="block text-slate-500">{usernameFromAuthEmail(user.email)?'Usuário: '+usernameFromAuthEmail(user.email):user.email}</span></td>
     <td className="p-2">{user.department}<span className="block text-slate-500">{user.jobTitle||'Cargo não definido'}</span></td><td className="p-2">{user.role}<span className="block text-slate-500">Com login{linked(user.id).length?' · vínculo operacional':''}</span></td>
     <td className="p-2">{user.active?'Ativo':'Desativado'}</td>
     <td className="p-2"><details><summary className="cursor-pointer font-semibold" aria-label={'Ações de '+user.name}>•••</summary><div className="mt-2 flex flex-col items-start gap-2">{protectedAdmin?<><span>Administrador inicial protegido</span><button type="button" disabled={busy} className="text-blue-700" onClick={()=>onEdit(user)}>Editar cargo e departamento</button></>:<button type="button" disabled={busy} className="font-semibold text-blue-700" onClick={()=>onEdit(user)}>Editar nome e acesso</button>}
      
      {linked(user.id).map(p=><React.Fragment key={p.id}><button type="button" disabled={busy} className="text-blue-700" onClick={()=>onEditParticipant?.(p)}>Editar vínculo: {p.name}</button>{onRemoveParticipant&&<button type="button" disabled={busy} className="font-semibold text-rose-700" onClick={()=>onRemoveParticipant(p)}>Excluir cadastro operacional: {p.name}</button>}</React.Fragment>)}
      {usernameFromAuthEmail(user.email)&&user.id!==currentUid&&<button type="button" disabled={busy} className="ml-3 font-semibold text-amber-800" onClick={()=>onResetUsername(user)}>Redefinir senha</button>}
     </div></details>{!protectedAdmin&&user.id!==currentUid&&<button type="button" disabled={busy} className="ml-3 font-semibold text-rose-700" onClick={()=>onRemove(user)}>Excluir usuário</button>}</td>
    </tr>;
   })}{visibleParticipants.map(person=><tr key={'participant:'+person.id} className="border-b">
    <td className="p-2">{person.name}<span className="block text-slate-500">{person.linkedUserId?'Conta vinculada indisponível':'Sem login cadastrado'}</span></td>
    <td className="p-2">{person.department||'Sem departamento'}<span className="block text-slate-500">{person.jobTitle||'Cargo não definido'}</span></td>
    <td className="p-2">Sem acesso ao sistema</td><td className="p-2">{person.active?'Ativo':'Desativado'}</td>
    <td className="p-2"><details><summary className="cursor-pointer font-semibold" aria-label={'Ações de '+person.name}>•••</summary><div className="mt-2 flex flex-col items-start gap-2"><button type="button" disabled={busy} className="font-semibold text-blue-700" onClick={()=>onEditParticipant?.(person)}>Editar / vincular login</button><button type="button" disabled={busy} className="font-semibold text-amber-800" onClick={()=>onToggleParticipant?.(person)}>{person.active?'Desativar':'Reativar'}</button></div></details>{onRemoveParticipant&&<button type="button" disabled={busy} className="font-semibold text-rose-700" onClick={()=>onRemoveParticipant(person)}>Excluir participante</button>}</td>
   </tr>)}</tbody>
  </table></div>
 </section>;
}
