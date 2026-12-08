import {IdentityOverview,IdentitySimulator,IdentitySessions,IdentityPlanning,IdentityAccessHistory} from './accounts/IdentityManagerPanels';
import {IDENTITY_POLICY_KINDS,type IdentityPolicyKind,type AccountAccessEvent} from '../services/identityGovernance';
import {ProcessAssigneeSettings} from './ProcessAssigneeSettings';
import {WorkflowParticipantsSection} from './accounts/WorkflowParticipantsSection';
import {watchWorkflowParticipants,saveWorkflowParticipant,deleteWorkflowParticipant} from '../services/workflowParticipants';
import type {WorkflowParticipant} from '../utils/workflowParticipants';
import React, {useState, useEffect} from 'react';
import {useAccess} from './AccessGate';
import {useTechnicalFailure} from './TechnicalLogsPanel';
import {INITIAL_ADMIN_EMAIL} from '../services/accessPolicy';
import type {AccessInvitation,AccountProfile} from '../services/accessPolicy';
import {authorizeAccount,updateAccount,updateProtectedAdministratorDetails,addDepartment,setDepartmentActive,renameDepartment,deleteDepartment,watchInvitations,setInvitationActive,removeManagedAccess,watchAccessRequests,approveAccessRequest,rejectAccessRequest} from '../services/accountAccess';
import type {AccessRequest} from '../services/accountAccess';
import {OrganizationAccessOverview,OrganizationActivity} from './accounts/OrganizationOverview';
import {JobTitlesSection,useJobTitles} from './accounts/JobTitlesSection';
import {sendGmailInvitation} from '../services/gmailInvites';
import {AccountUsersTable} from './accounts/AccountUsersTable';
import {AccountInvitationsSection} from './accounts/AccountInvitationsSection';
import {AccountDepartmentsSection} from './accounts/AccountDepartmentsSection';
import {AccountRemovalDialog} from './accounts/AccountRemovalDialog';
import type {RemovalTarget} from './accounts/AccountRemovalDialog';
import {AccessRequestsSection} from './accounts/AccessRequestsSection';
import {EditAccountForm} from './accounts/EditAccountForm';
import {IdentityViewportDialog} from './accounts/IdentityViewportDialog';
import {InviteUserForm} from './accounts/InviteUserForm';
import {UsernameAccountSection} from './accounts/UsernameAccountSection';
import {createUsernameAccount,resetUsernamePassword} from '../services/accountAccess';
import type {UsernameCredentials} from '../services/accountAccess';
export function AccountManagementView({stages=[],sharedParticipants,sharedParticipantError=''}:{stages?:import('../types').Stage[];sharedParticipants?:WorkflowParticipant[];sharedParticipantError?:string}={}){
 const {profile,users,departments}=useAccess();
 const [tab,setTab]=useState<'overview'|'users'|'departments'|'jobs'|'profiles'|'audit'|'simulation'|'sessions'|'governance'|'profilePlans'|'stageResponsibilities'|IdentityPolicyKind>('overview');
 const [userMode,setUserMode]=useState<'directory'|'requests'>('directory');
 const [createMode,setCreateMode]=useState<'none'|'invite'|'username'|'participant'>('none');
 const [localParticipants,setParticipants]=useState<WorkflowParticipant[]>([]);
 const participants=sharedParticipants??localParticipants;
 const [participantEditing,setParticipantEditing]=useState<WorkflowParticipant|null>(null);
 const [localParticipantError,setParticipantError]=useState('');
 const participantError=sharedParticipants!==undefined?sharedParticipantError:localParticipantError;
 const hasSharedDirectory=sharedParticipants!==undefined;
 useEffect(()=>{if(hasSharedDirectory||profile.role!=='Administrador'||!profile.active)return;return watchWorkflowParticipants(items=>{setParticipants(items);setParticipantError('');},e=>setParticipantError(e.message),true);},[hasSharedDirectory,profile.role,profile.active]);
 const jobTitles=useJobTitles(profile.role==='Administrador');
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
 useTechnicalFailure(profile.id,'settings/accounts','account-management',error);
 const [message,setMessage]=useState('');
 const [busy,setBusy]=useState(false);
 const [editing,setEditing]=useState<AccountProfile|null>(null);
 const [editReason,setEditReason]=useState('');
 const [editProtocol,setEditProtocol]=useState<'0'|'1'>('0');
 const startEdit=(user:AccountProfile)=>{setCreateMode('none');setParticipantEditing(null);setError('');setEditReason('');setEditProtocol('0');setEditing({...user});};
 const restoreAccount=(event:AccountAccessEvent)=>{
  const user=users.find(u=>u.id===event.uid);if(!user){setError('Conta não encontrada; restauração não disponível.');return;}
  if(!window.confirm('Preparar reversão da conta? Revise as autorizações antes de salvar.'))return;
  const before=event.before as Partial<AccountProfile>;
  const next:AccountProfile={...user,jobTitle:before.jobTitle||'',department:before.department??user.department,departmentId:before.departmentId??user.departmentId};
  if(user.email.toLowerCase()!==INITIAL_ADMIN_EMAIL){Object.assign(next,{name:before.name??user.name,role:before.role??user.role,department:before.department??user.department,active:before.active??user.active,processPermissions:before.processPermissions??(before.canEditProcesses?['edit']:[]),canEditProcesses:before.canEditProcesses===true});}
  setEditReason('Reversão do registro '+event.id);setEditProtocol('1');setEditing(next);
 };
 const policyKind=tab==='profilePlans'?'profiles':IDENTITY_POLICY_KINDS.some(k=>k.id===tab)&&tab!=='profiles'?tab as IdentityPolicyKind:'governance';
 const planningVisible=tab==='governance'||tab==='profilePlans'||(tab!=='profiles'&&IDENTITY_POLICY_KINDS.some(k=>k.id===tab));

 const [removing,setRemoving]=useState<RemovalTarget|null>(null);
 const [confirmation,setConfirmation]=useState('');
 const [generatedInvite,setGeneratedInvite]=useState<{link:string;message:string}|null>(null);
 const [usernameCredentials,setUsernameCredentials]=useState<UsernameCredentials|null>(null);
 const [requestRoles,setRequestRoles]=useState<Record<string,AccountProfile['role']>>({});
 const [requestPermissions,setRequestPermissions]=useState<Record<string,NonNullable<AccountProfile['processPermissions']>>>({});
 const [requestDepartments,setRequestDepartments]=useState<Record<string,string>>({});

 useEffect(()=>{if(profile.role!=='Administrador'||!profile.active)return;return watchInvitations(setInvites,e=>setError(e.message));},[profile.role]);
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
 return <div className="mx-auto max-w-6xl space-y-4">
 <header><h1 className="text-2xl font-extrabold text-blue-950">Identity Manager — Gestão de Identidade e Acesso</h1><p className="mt-1 text-sm text-slate-500">Identidades, organização, permissões efetivas e governança de políticas.</p></header>
 <nav aria-label="Identity Manager" className="flex flex-wrap gap-1 border-b pb-2">{([{id:'overview',label:'Visão geral'},{id:'users',label:'Usuários'},{id:'departments',label:'Departamentos'},{id:'jobs',label:'Cargos'},{id:'stageResponsibilities',label:'Responsáveis por etapa'},{id:'profiles',label:'Matriz de permissões'},{id:'simulation',label:'Simulador'},{id:'sessions',label:'Sessões de presença'},{id:'audit',label:'Auditoria cadastral'},{id:'governance',label:'Governança'}] as const).map(item=><button key={item.id} type="button" aria-pressed={tab===item.id} onClick={()=>setTab(item.id)} className={'rounded-lg px-3 py-2 text-sm font-semibold '+(tab===item.id?'bg-blue-700 text-white':'text-slate-600 hover:bg-slate-100')}>{item.label}</button>)}</nav>
 <nav aria-label="Planejamento de políticas IAM" className="flex flex-wrap gap-1 border-b pb-2"><span className="self-center text-xs font-bold text-amber-800">Planejamento documental:</span>{IDENTITY_POLICY_KINDS.map(item=>{const id=item.id==='profiles'?'profilePlans':item.id;return <button key={id} type="button" aria-pressed={tab===id} onClick={()=>setTab(id)} className={'rounded-lg px-3 py-2 text-xs font-semibold '+(tab===id?'bg-blue-700 text-white':'border text-slate-600')}>{item.label}</button>})}</nav>
 {tab==='overview'&&<IdentityOverview/>}
 {tab==='stageResponsibilities'&&<ProcessAssigneeSettings actor={profile} users={users} stages={stages}/>}
 {tab==='simulation'&&<IdentitySimulator users={users} departments={departments}/>}
 {tab==='sessions'&&<IdentitySessions/>}
 <div hidden={!planningVisible}><IdentityPlanning actor={profile} kind={policyKind}/></div>
 {tab==='governance'&&<IdentityAccessHistory onRestore={restoreAccount}/>}

 {error&&<p role="alert" className="rounded bg-rose-50 p-3 text-sm text-rose-800">{error}</p>}{message&&<p role="status" className="rounded bg-emerald-50 p-3 text-sm text-emerald-800">{message}</p>}
 {tab==='users'&&<section className="space-y-3">
 <nav aria-label="Tipos de cadastro" className="flex flex-wrap gap-2">{([{id:'directory',label:'Todos os usuários'},{id:'requests',label:'Solicitações e convites'}] as const).map(item=><button key={item.id} type="button" aria-pressed={userMode===item.id} onClick={()=>setUserMode(item.id)} className={'rounded border px-3 py-1.5 text-xs font-semibold '+(userMode===item.id?'border-blue-600 text-blue-700':'text-slate-600')}>{item.label}{item.id==='requests'&&requests.some(r=>r.status==='pending')?' ('+requests.filter(r=>r.status==='pending').length+')':''}</button>)}</nav>

 {userMode==='requests'&&<><AccessRequestsSection requests={requests} departments={departments} roles={requestRoles}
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
<AccountInvitationsSection invites={invites} busy={busy}
   onToggle={i=>action(()=>setInvitationActive(i.email,!i.active),'Autorização atualizada.')}
   onRemove={i=>{setError('');setConfirmation('');setRemoving({kind:'invitation',name:i.name,email:i.email});}}
 /></>}
 {userMode==='directory'&&<>
 <div className="flex flex-wrap justify-end gap-2"><button type="button" onClick={()=>{setParticipantEditing(null);setCreateMode(createMode==='participant'?'none':'participant');}} aria-expanded={createMode==='participant'} className="rounded-lg border px-3 py-2 text-sm font-semibold">+ Cadastrar sem login</button><button type="button" onClick={()=>setCreateMode(createMode==='invite'?'none':'invite')} aria-expanded={createMode==='invite'} className="rounded-lg bg-emerald-700 px-3 py-2 text-sm font-semibold text-white">+ Convidar por e-mail</button><button type="button" onClick={()=>setCreateMode(createMode==='username'?'none':'username')} aria-expanded={createMode==='username'} className="rounded-lg border px-3 py-2 text-sm font-semibold">+ Criar login</button></div>
 {createMode==='invite'&&<InviteUserForm name={name} email={email} role={role} department={department} jobTitle={jobTitle} onJobTitleChange={setJobTitle} departments={departments}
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
 />}
 {(createMode==='username'||usernameCredentials)&&<UsernameAccountSection departments={departments} busy={busy} credentials={usernameCredentials}
  onCreate={input=>{setUsernameCredentials(null);void action(async()=>{setUsernameCredentials(await createUsernameAccount(input));},'Usuário provisionado. Entregue a senha temporária por canal seguro.');}}
  onDismiss={()=>setUsernameCredentials(null)}
 />}
 {createMode==='participant'&&<IdentityViewportDialog key={participantEditing?.id||'new'} label={participantEditing?'Editar cadastro operacional':'Cadastrar pessoa sem login'} wide><WorkflowParticipantsSection actor={profile} accounts={users} departments={departments} jobTitles={jobTitles} initialParticipant={participantEditing} formOnly onClose={()=>{setCreateMode('none');setParticipantEditing(null);}}/></IdentityViewportDialog>}
 {participantError&&<p role="alert" className="text-sm text-rose-700">Não foi possível carregar todos os participantes: {participantError}</p>}
 <AccountUsersTable users={users} participants={participants} currentUid={profile.id} busy={busy}
   onRemoveParticipant={person=>{setError('');setMessage('');setConfirmation('');setRemoving({kind:'participant',name:person.name,participantId:person.id,updatedAt:person.updatedAt});}}
   onEditParticipant={person=>{setEditing(null);setParticipantEditing(person);setCreateMode('participant');}}
   onToggleParticipant={person=>action(()=>saveWorkflowParticipant({...person,jobTitle:undefined,active:!person.active},profile),'Situação atualizada; vínculos e referências preservados.')}
   onEdit={startEdit}
   onResetUsername={user=>{
    if(!window.confirm('Redefinir a senha de '+user.name+'? A senha anterior deixará de funcionar e a nova deverá ser trocada no próximo login.'))return;
    setUsernameCredentials(null);
    void action(async()=>{setUsernameCredentials(await resetUsernamePassword(user.id));},'Senha temporária gerada. Entregue-a por canal seguro.');
   }}
   onRemove={user=>{setError('');setMessage('');setConfirmation('');setRemoving({kind:'account',name:user.name,email:user.email,uid:user.id});}}
 />
 </>}</section>}
 {tab==='departments'&&<AccountDepartmentsSection departments={departments} users={users} name={newDepartment} busy={busy} onNameChange={setNewDepartment}
   onCreate={()=>action(async()=>{
     if(departments.some(d=>d.name.toLowerCase()===newDepartment.trim().toLowerCase()))throw Error('Este departamento já existe.');
     await addDepartment(newDepartment);setNewDepartment('');
   },'Departamento criado.')}
   onToggle={d=>action(()=>setDepartmentActive(d,!d.active),'Departamento atualizado. Usuários de departamento desativado não podem entrar.')}
   onRename={(d,value)=>action(()=>renameDepartment(d,value),'Departamento renomeado; vínculos atualizados.')}
   onDelete={d=>action(()=>deleteDepartment(d),'Departamento excluído do catálogo. Histórico preservado.')}
 />}
 {tab==='jobs'&&<JobTitlesSection users={users} data={jobTitles} actor={profile}/>}
 {tab==='profiles'&&<OrganizationAccessOverview users={users} onEdit={startEdit}/>}
 {tab==='audit'&&<OrganizationActivity users={users} requests={requests} invites={invites}/>}
 {removing&&<AccountRemovalDialog
   target={removing} confirmation={confirmation} busy={busy} error={error}
   onConfirmationChange={setConfirmation}
   onRemove={()=>action(async()=>{if(confirmation.trim()!=='EXCLUIR')throw Error('Confirme a exclusão.');if(removing.kind==='participant')await deleteWorkflowParticipant(removing.participantId,removing.updatedAt,profile);else await removeManagedAccess(removing);setRemoving(null);setConfirmation('');},removing.kind==='participant'?'Cadastro operacional excluído. Histórico e conta vinculada preservados.':'Registro removido. Contas e solicitações também têm sua identidade Firebase excluída pelo serviço administrativo.')}
   onCancel={()=>{setRemoving(null);setConfirmation('');}}
 />}
 {editing&&<IdentityViewportDialog label="Editar usuário" onDismiss={()=>{if(!busy)setEditing(null);}}>{error&&<p role="alert" className="mb-3 rounded bg-rose-50 p-3 text-sm text-rose-800">{error}</p>}<EditAccountForm editing={editing} departments={departments} busy={busy} onChange={setEditing}
  reason={editReason} onReasonChange={setEditReason} protocol={editProtocol}
  onSave={()=>{if(!editReason.trim()){setError('Informe a justificativa da alteração.');return;}
   const current=users.find(u=>u.id===editing.id);if(!current||current.updatedAt!==editing.updatedAt){setError('O cadastro mudou. Feche e reabra a edição.');return;}
   const labels:Record<string,string>={name:'Nome',role:'Perfil',department:'Departamento',jobTitle:'Cargo',active:'Conta ativa',processPermissions:'Permissões'};
   const keys=['name','role','department','jobTitle','active','processPermissions'] as const;
   const differences=keys.filter(k=>JSON.stringify(current[k]??null)!==JSON.stringify(editing[k]??null)).map(k=>labels[k]+': '+JSON.stringify(current[k]??null)+' → '+JSON.stringify(editing[k]??null));
   if(!differences.length){setError('Nenhuma alteração identificada.');return;}
   if(!window.confirm('Publicar as alterações de acesso desta conta?\n\n'+differences.join('\n')+'\n\nJustificativa: '+editReason))return;
   void action(async()=>{const metadata={reason:editReason,protocol:editProtocol,expectedUpdatedAt:editing.updatedAt};
   if(editing.email.toLowerCase()===INITIAL_ADMIN_EMAIL)await updateProtectedAdministratorDetails(editing,editing.departmentId,editing.jobTitle||'',metadata);
   else {const permissions=editing.processPermissions??(editing.canEditProcesses?['edit']:[]);await updateAccount(editing,{name:editing.name,role:editing.role,department:editing.department,jobTitle:editing.jobTitle||'',active:editing.active,canEditProcesses:permissions.includes('edit'),processPermissions:permissions as AccountProfile['processPermissions']},departments,metadata);}
   setEditing(null);
  },'Acesso atualizado.');}}
  onCancel={()=>setEditing(null)}
 /></IdentityViewportDialog>}
 </div>;
}
