import assert from 'node:assert/strict';
import React from 'react';
import {renderToStaticMarkup} from 'react-dom/server';
import type {AccountProfile,Department,AccessInvitation} from '../src/services/accessPolicy';
import type {AccessRequest} from '../src/services/accountAccess';
import {OrganizationAccessOverview,OrganizationActivity} from '../src/components/accounts/OrganizationOverview';
import {AccountUsersTable} from '../src/components/accounts/AccountUsersTable';
import {AccountInvitationsSection} from '../src/components/accounts/AccountInvitationsSection';
import {AccountDepartmentsSection} from '../src/components/accounts/AccountDepartmentsSection';
import {AccountRemovalDialog} from '../src/components/accounts/AccountRemovalDialog';
import {AccessRequestsSection} from '../src/components/accounts/AccessRequestsSection';
import {EditAccountForm} from '../src/components/accounts/EditAccountForm';
import {InviteUserForm} from '../src/components/accounts/InviteUserForm';

const noop=()=>{};
const profile=(id:string,email:string):AccountProfile=>({
 id,name:'Pessoa de teste',email,role:'Responsável',department:'Operações',
 departmentId:'operations',active:true,avatar:'',createdAt:'2026-01-01',updatedAt:'2026-01-01',
});
const departments:Department[]=[{id:'operations',name:'Operações',active:true},{id:'blocked',name:'Inativo',active:false}];
const member={...profile('member-1','member@example.com'),jobTitle:'Assistente Administrativo III'};
const root=profile('root-1','yhanrl16@gmail.com');
const html=renderToStaticMarkup(<AccountUsersTable users={[member,root]} currentUid={root.id} busy={false} onEdit={noop} onRemove={noop} onResetUsername={noop}/>);
assert.equal(html.split('Excluir usuário').length-1,1,'apenas usuário não protegido pode ser excluído');
assert.ok(html.includes('Administrador inicial protegido'));assert.ok(html.includes('Assistente Administrativo III'));assert.ok(html.includes('Editar cargo'));

const invite:AccessInvitation={email:'new@example.com',name:'Convidada',role:'Responsável',department:'Operações',departmentId:'operations',active:true,claimedUid:null,updatedAt:'2026-01-01'};
const inviteHtml=renderToStaticMarkup(<AccountInvitationsSection invites={[invite,{...invite,email:'used@example.com',claimedUid:'used-uid'}]} busy={false} onToggle={noop} onRemove={noop}/>);
assert.ok(inviteHtml.includes('new@example.com'));
assert.ok(!inviteHtml.includes('used@example.com'),'convites vinculados não são listados como pendentes');
assert.ok(inviteHtml.includes('Excluir convite'));

const departmentsHtml=renderToStaticMarkup(<AccountDepartmentsSection departments={departments} name="" busy={false} onNameChange={noop} onCreate={noop} onToggle={noop}/>);
assert.ok(departmentsHtml.includes('Novo departamento'));
assert.ok(!departmentsHtml.includes('>Desativar</button>')===false,'departamentos não protegidos admitem desativação');
const pending:AccessRequest={uid:'req-1',name:'Solicitante',email:'req@example.com',status:'pending',createdAt:'2026-01-01',updatedAt:'2026-01-01'};
const approved:AccessRequest={...pending,uid:'req-2',status:'approved'};
const requestsHtml=renderToStaticMarkup(<AccessRequestsSection requests={[pending,approved]} departments={departments} roles={{}} permissions={{}} onPermissionsChange={noop} departmentIds={{'req-1':'operations'}} currentUid={root.id} busy={false} onRoleChange={noop} onDepartmentChange={noop} onApprove={noop} onReject={noop} onRemove={noop}/>);
assert.ok(requestsHtml.includes('Solicitações de primeiro acesso (1)'));
assert.ok(requestsHtml.includes('Solicitações anteriores'));
assert.ok(requestsHtml.includes('Excluir solicitação'));

const denied=renderToStaticMarkup(<AccountRemovalDialog target={{kind:'account',name:member.name,email:member.email,uid:member.id}} confirmation="" busy={false} error="" onConfirmationChange={noop} onRemove={noop} onCancel={noop}/>);
assert.ok(denied.includes('role="dialog"'));
assert.match(denied,/disabled=""[^>]*>Confirmar remoção</);
const ready=renderToStaticMarkup(<AccountRemovalDialog target={{kind:'invitation',name:invite.name,email:invite.email}} confirmation="EXCLUIR" busy={false} error="" onConfirmationChange={noop} onRemove={noop} onCancel={noop}/>);
assert.ok(!/disabled=""[^>]*>Confirmar remoção</.test(ready),'exclusão só habilitada com confirmação');

const editHtml=renderToStaticMarkup(<EditAccountForm editing={member} departments={departments} busy={false} onChange={noop} onSave={noop} onCancel={noop}/>);
assert.ok(editHtml.includes('Permissões individuais do processo'));assert.ok(editHtml.includes('Cargo'));assert.ok(editHtml.includes('Assistente Administrativo III'));
const rootEdit=renderToStaticMarkup(<EditAccountForm editing={root} departments={departments} busy={false} onChange={noop} onSave={noop} onCancel={noop}/>);assert.ok(rootEdit.includes('Cargo'));assert.ok(!rootEdit.includes('Permissões individuais do processo'));
const newHtml=renderToStaticMarkup(<InviteUserForm name="" email="" role="Responsável" department="" departments={departments} permissions={[]} busy={false} generatedInvite={null} onNameChange={noop} onEmailChange={noop} onRoleChange={noop} onDepartmentChange={noop} onPermissionsChange={noop} onAuthorize={noop} onCopy={noop} onSend={noop}/>);
assert.ok(newHtml.includes('Autorizar e gerar convite'));
assert.ok(newHtml.includes('E-mail de login'));
console.log('Componentes de gestão de contas: visualização, convites, solicitações, proteção e confirmação OK.');

const orgUsers=renderToStaticMarkup(<AccountUsersTable users={[member,root]} currentUid={root.id} busy={false} onEdit={noop} onRemove={noop} onResetUsername={noop}/>);
assert.ok(orgUsers.includes('Assistente Administrativo III'));
assert.ok(orgUsers.includes('Pesquisar usuário'));
const deptMembers=renderToStaticMarkup(<AccountDepartmentsSection departments={departments} users={[member]} name="" busy={false} onNameChange={noop} onCreate={noop} onToggle={noop}/>);
assert.ok(deptMembers.includes('1 ativos / 1 usuários'));
const overview=renderToStaticMarkup(<OrganizationAccessOverview users={[member,root]} onEdit={noop}/>);
assert.ok(overview.includes('Perfis de acesso'));
assert.ok(overview.includes('0 / 1'));
assert.ok(overview.includes('1 / 1'));
const activity=renderToStaticMarkup(<OrganizationActivity users={[member]} requests={[pending]} invites={[invite]}/>);
assert.ok(activity.includes('Atividade cadastral'));
assert.ok(activity.includes('não constitui')||activity.includes('Não constitui'));
assert.ok(activity.includes('Pessoa de teste'));

const participant={id:'external-1',name:'Pessoa sem login',department:'Arquivo',jobTitle:'Arquivista',active:true,linkedUserId:'',functions:[],createdAt:'2026-12-04',createdBy:root.id,updatedAt:'2026-12-04'};
const linked={...participant,id:'linked-1',name:'Referência vinculada',linkedUserId:member.id};
const combined=renderToStaticMarkup(<AccountUsersTable users={[member,root]} participants={[participant,linked]} currentUid={root.id} busy={false} onEdit={noop} onRemove={noop} onResetUsername={noop} onEditParticipant={noop} onToggleParticipant={noop}/>);
assert.ok(combined.includes('Pessoa sem login')&&combined.includes('Arquivista')&&combined.includes('Sem acesso ao sistema'));
assert.ok(combined.includes('Editar / vincular login')&&combined.includes('Editar vínculo: Referência vinculada'));
assert.equal((combined.match(/<tr(?:\s|>)/g)||[]).length,4,'Cabeçalho e três pessoas, sem duplicação do vínculo');
assert.equal((combined.match(/Excluir usuário/g)||[]).length,1,'Participante sem login não usa ações de autenticação');

const departmentActions=renderToStaticMarkup(<AccountDepartmentsSection departments={[...departments,{id:'gone',name:'Excluído',active:false,deletedAt:'2026-12-08',deletedBy:'admin'}]} name="" busy={false} onNameChange={noop} onCreate={noop} onToggle={noop} onRename={noop} onDelete={noop}/>);
assert.match(departmentActions,/Editar departamento Operações/);assert.match(departmentActions,/Excluir departamento Operações/);assert.doesNotMatch(departmentActions,/Excluir departamento Excluído/);

const removableParticipants=renderToStaticMarkup(<AccountUsersTable users={[member,root]} participants={[participant,linked,{...participant,id:'deleted-person',name:'Cadastro excluído',active:false,deletedAt:'2026-12-08'}]} currentUid={root.id} busy={false} onEdit={noop} onRemove={noop} onResetUsername={noop} onRemoveParticipant={noop}/>);
assert.match(removableParticipants,/Excluir participante/);assert.match(removableParticipants,/Excluir cadastro operacional: Referência vinculada/);assert.doesNotMatch(removableParticipants,/Cadastro excluído/);
const participantRemoval=renderToStaticMarkup(<AccountRemovalDialog target={{kind:'participant',name:participant.name,participantId:participant.id,updatedAt:participant.updatedAt}} confirmation="EXCLUIR" busy={false} error="" onConfirmationChange={noop} onRemove={noop} onCancel={noop}/>);
assert.match(participantRemoval,/Não exclui uma eventual conta de login vinculada/);
