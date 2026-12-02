import {WorkflowParticipantsSection} from './accounts/WorkflowParticipantsSection';
import React, {useState, useEffect} from 'react';
import {useAccess} from './AccessGate';
import {INITIAL_ADMIN_EMAIL} from '../services/accessPolicy';
import type {AccessInvitation,AccountProfile} from '../services/accessPolicy';
import {authorizeAccount,updateAccount,updateAccountJobTitle,addDepartment,setDepartmentActive,watchInvitations,setInvitationActive,removeManagedAccess,watchAccessRequests,approveAccessRequest,rejectAccessRequest} from '../services/accountAccess';
import type {AccessRequest} from '../services/accountAccess';
import {NewBadge} from './NewBadge';
import {sendGmailInvitation} from '../services/gmailInvites';
import {AccountUsersTable} from './accounts/AccountUsersTable';
import {AccountInvitationsSection} from './accounts/AccountInvitationsSection';
import {AccountDepartmentsSection} from './accounts/AccountDepartmentsSection';
import {AccountRemovalDialog} from './accounts/AccountRemovalDialog';
import type {RemovalTarget} from './accounts/AccountRemovalDialog';
import {AccessRequestsSection} from './accounts/AccessRequestsSection';
import {EditAccountForm} from './accounts/EditAccountForm';
import {InviteUserForm} from './accounts/InviteUserForm';
import {UsernameAccountSection} from './accounts/UsernameAccountSection';
import {createUsernameAccount,resetUsernamePassword} from '../services/accountAccess';
import type {UsernameCredentials} from '../services/accountAccess';
export function AccountManagementView(){
 const {profile,users,departments}=useAccess();
 const [invites,setInvites]=useState<AccessInvitation[]>([]);
 const [requests,setRequests]=useState<AccessRequest[]>([]);
 const [name,setName]=useState('');
 const [email,setEmail]=useState('');
 const [role,setRole]=useState<AccountProfile['role']>('Responsável');
 const [department,setDepartment]=useState('');
 const [jobTitle,setJobTitle]=useState('');
 const [requestJobTitles,setRequestJobTitles]=useState<Record<string,string>>({});
 const [newPermissions,setNewPermissions]=useState<string[]>([]);
 const [newDepartment,setNewDepartment]=useState('');
 const [error,setError]=useState('');
 const [message,setMessage]=useState('');
 const [busy,setBusy]=useState(false);
 const [editing,setEditing]=useState<AccountProfile|null>(null);
 const [removing,setRemoving]=useState<RemovalTarget|null>(null);
 const [confirmation,setConfirmation]=useState('');
 const [generatedInvite,setGeneratedInvite]=useState<{link:string;message:string}|null>(null);
 const [usernameCredentials,setUsernameCredentials]=useState<UsernameCredentials|null>(null);
 const [requestRoles,setRequestRoles]=useState<Record<string,AccountProfile['role']>>({});
 const [requestPermissions,setRequestPermissions]=useState<Record<string,NonNullable<AccountProfile['processPermissions']>>>({});
 const [requestDepartments,setRequestDepartments]=useState<Record<string,string>>({});

 useEffect(()=>{if(profile.role!=='Administrador')return;return watchInvitations(setInvites,e=>setError(e.message));},[profile.role]);
 useEffect(()=>{if(profile.role!=='Administrador')return;return watchAccessRequests(setRequests,e=>setError(e.message));},[profile.role]);
 const action=async(fn:()=>Promise<unknown>,success:string)=>{
  setBusy(true);
  setError('');
  setMessage('');
  try{
   await fn();
   setMessage(success);
  }catch(e){
   setError(e instanceof Error?e.message:'Não foi possível salvar.');
  }finally{
   setBusy(false);
  }
 };
 if(profile.role!=='Administrador')return <p role="alert">Somente o administrador pode gerenciar acessos.</p>;
 return <div className="mx-auto max-w-6xl space-y-5"><header><h1 className="text-2xl font-extrabold text-blue-950">Usuários e departamentos<NewBadge feature="account-management-v1" label="Gerenciamento de login"/></h1><p className="mt-2 text-sm text-slate-500">Você pode autorizar um e-mail antes de a pessoa existir no Firebase. No primeiro acesso, o convidado entra com Google ou cria sua autenticação e confirma o e-mail. Para excluir também a identidade Firebase, publique a função administrativa de exclusão.</p></header>{error&&<p role="alert" className="rounded bg-rose-50 p-3 text-sm text-rose-800">{error}</p>}{message&&<p role="status" className="rounded bg-emerald-50 p-3 text-sm text-emerald-800">{message}</p>}
 <WorkflowParticipantsSection actor={profile} accounts={users}/>
 <AccessRequestsSection requests={requests} departments={departments} roles={requestRoles}
  jobTitles={requestJobTitles} onJobTitleChange={(uid,value)=>setRequestJobTitles(old=>({...old,[uid]:value}))} departmentIds={requestDepartments} currentUid={profile.id} busy={busy}
  permissions={requestPermissions} onPermissionsChange={(uid,permissions)=>setRequestPermissions(old=>({...old,[uid]:permissions}))}
  onRoleChange={(uid,role)=>setRequestRoles(old=>({...old,[uid]:role}))}
  onDepartmentChange={(uid,id)=>setRequestDepartments(old=>({...old,[uid]:id}))}
  onApprove={req=>action(async()=>{
   const dept=departments.find(d=>d.id===requestDepartments[req.uid]);
   if(!dept)throw Error('Selecione um departamento.');
   await approveAccessRequest(req,requestRoles[req.uid]||'Visualização',dept,requestPermissions[req.uid]||[],requestJobTitles[req.uid]||'');
  },'Solicitação aprovada. O usuário poderá validar novamente o acesso.')}
  onReject={req=>action(()=>rejectAccessRequest(req),'Solicitação recusada.')}
  onRemove={req=>{setError('');setMessage('');setConfirmation('');setRemoving({kind:'request',name:req.name,email:req.email,uid:req.uid});}}
 />
 <InviteUserForm name={name} email={email} role={role} department={department} jobTitle={jobTitle} onJobTitleChange={setJobTitle} departments={departments}
  permissions={newPermissions} busy={busy} generatedInvite={generatedInvite}
  onNameChange={setName} onEmailChange={setEmail} onRoleChange={setRole} onDepartmentChange={setDepartment}
  onPermissionsChange={setNewPermissions}
  onAuthorize={()=>action(async()=>{
   await authorizeAccount({name,email,role,department,jobTitle,active:true,canEditProcesses:newPermissions.includes('edit'),processPermissions:newPermissions as AccountProfile['processPermissions']},departments);
   const link=window.location.origin+window.location.pathname+'?activate=1&email='+encodeURIComponent(email.trim().toLowerCase());
   setGeneratedInvite({link,message:`Olá, ${name.trim()}! Seu acesso ao FLOWTASK foi autorizado para o e-mail ${email.trim().toLowerCase()}. Acesse ${link} e crie sua senha. Confirme seu e-mail para concluir.`});
   setName('');setEmail('');setJobTitle('');
  },'Convite autorizado. Copie a mensagem e envie ao destinatário.')}
  onCopy={()=>{if(generatedInvite)navigator.clipboard.writeText(generatedInvite.message).catch(()=>setError('Não foi possível copiar. Selecione o texto manualmente.'));}}
  onSend={()=>{if(generatedInvite)void action(()=>sendGmailInvitation(new URL(generatedInvite.link).searchParams.get('email')||'','Convite de acesso ao FLOWTASK',generatedInvite.message),'Convite enviado pelo Gmail. Confira também a pasta Enviados.');}}
 />
 <UsernameAccountSection departments={departments} busy={busy} credentials={usernameCredentials}
  onCreate={input=>{setUsernameCredentials(null);void action(async()=>{setUsernameCredentials(await createUsernameAccount(input));},'Usuário provisionado. Entregue a senha temporária por canal seguro.');}}
  onDismiss={()=>setUsernameCredentials(null)}
 />
 <AccountUsersTable users={users} currentUid={profile.id} busy={busy}
   onEdit={user=>setEditing({...user})}
   onResetUsername={user=>{
    if(!window.confirm('Redefinir a senha de '+user.name+'? A senha anterior deixará de funcionar e a nova deverá ser trocada no próximo login.'))return;
    setUsernameCredentials(null);
    void action(async()=>{setUsernameCredentials(await resetUsernamePassword(user.id));},'Senha temporária gerada. Entregue-a por canal seguro.');
   }}
   onRemove={user=>{setError('');setMessage('');setConfirmation('');setRemoving({kind:'account',name:user.name,email:user.email,uid:user.id});}}
 />
 {removing&&<AccountRemovalDialog
   target={removing} confirmation={confirmation} busy={busy} error={error}
   onConfirmationChange={setConfirmation}
   onRemove={()=>action(async()=>{await removeManagedAccess(removing);setRemoving(null);setConfirmation('');},'Registro removido. Contas e solicitações também têm sua identidade Firebase excluída pelo serviço administrativo.')}
   onCancel={()=>{setRemoving(null);setConfirmation('');}}
 />}
 {editing&&<EditAccountForm editing={editing} departments={departments} busy={busy} onChange={setEditing}
  onSave={()=>action(async()=>{
   if(editing.email.toLowerCase()===INITIAL_ADMIN_EMAIL)await updateAccountJobTitle(editing,editing.jobTitle||'');
   else await updateAccount(editing,{name:editing.name,role:editing.role,department:editing.department,jobTitle:editing.jobTitle||'',active:editing.active,canEditProcesses:(editing.processPermissions||[]).includes('edit'),processPermissions:editing.processPermissions||[]},departments);
   setEditing(null);
  },'Acesso atualizado.')}
  onCancel={()=>setEditing(null)}
 />}
 <AccountInvitationsSection invites={invites} busy={busy}
   onToggle={i=>action(()=>setInvitationActive(i.email,!i.active),'Autorização atualizada.')}
   onRemove={i=>{setError('');setConfirmation('');setRemoving({kind:'invitation',name:i.name,email:i.email});}}
 />
 <AccountDepartmentsSection departments={departments} name={newDepartment} busy={busy} onNameChange={setNewDepartment}
   onCreate={()=>action(async()=>{
     if(departments.some(d=>d.name.toLowerCase()===newDepartment.trim().toLowerCase()))throw Error('Este departamento já existe.');
     await addDepartment(newDepartment);setNewDepartment('');
   },'Departamento criado.')}
   onToggle={d=>action(()=>setDepartmentActive(d,!d.active),'Departamento atualizado. Usuários de departamento desativado não podem entrar.')}
 />
 </div>;
}
