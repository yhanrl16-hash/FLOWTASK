import {getFirestore,doc,runTransaction,collection,onSnapshot,query,where,setDoc,updateDoc,serverTimestamp,getDocsFromServer} from 'firebase/firestore';
import {signInWithEmailAndPassword,createUserWithEmailAndPassword,sendEmailVerification,sendPasswordResetEmail,signOut,EmailAuthProvider,reauthenticateWithCredential,updatePassword} from 'firebase/auth';
import {auth,signInGoogleAccount} from './googleAuth';
import {getFunctions,httpsCallable} from 'firebase/functions';
import {usernameAuthEmail,normalizeUsername,strongUsernamePassword,usernameFromAuthEmail} from '../utils/usernameCredentials';
import { clearSessionDraftsForUser } from '../hooks/useSessionDraftState';
import {INITIAL_ADMIN_EMAIL,INITIAL_DEPARTMENTS,normalizeEmail,validateAccount,validateDepartmentName,departmentNameKey,departmentProtected} from './accessPolicy';
import type {AccountProfile,Department,AccessInvitation} from './accessPolicy';
export const accessDb=getFirestore(auth.app);
export const loginGoogle=signInGoogleAccount;
export const loginPassword=(email:string,password:string)=>signInWithEmailAndPassword(auth,normalizeEmail(email),password);
export async function activatePassword(email:string,password:string){const result=await createUserWithEmailAndPassword(auth,normalizeEmail(email),password);await sendEmailVerification(result.user);return result;}
export const resetPassword=(email:string)=>sendPasswordResetEmail(auth,normalizeEmail(email));
/** Username is not an email address entered by the user. Firebase Auth still validates passwords. */
export const loginUsername=(username:string,password:string)=>signInWithEmailAndPassword(auth,usernameAuthEmail(username),password);
export const loginWithIdentifier=(identifier:string,password:string)=>
 identifier.includes('@')?loginPassword(identifier,password):loginUsername(identifier,password);
export type UsernameCredentials={username:string;temporaryPassword:string};
export type UsernameAccountInput={
 username:string;name:string;role:AccountProfile['role'];departmentId:string;jobTitle?:string;
 processPermissions:AccountProfile['processPermissions'];
};
export async function createUsernameAccount(data:UsernameAccountInput):Promise<UsernameCredentials>{
 const call=httpsCallable<UsernameAccountInput,UsernameCredentials>(getFunctions(auth.app),'createUsernameAccount');
 const result=await call({...data,username:normalizeUsername(data.username)});
 return result.data;
}
export async function resetUsernamePassword(uid:string):Promise<UsernameCredentials>{
 const call=httpsCallable<{uid:string},UsernameCredentials>(getFunctions(auth.app),'resetUsernamePassword');
 return (await call({uid})).data;
}
export async function completeUsernamePasswordChange(newPassword:string):Promise<void>{
 const call=httpsCallable<{newPassword:string},{changed:boolean}>(getFunctions(auth.app),'completeUsernamePasswordChange');
 await call({newPassword});
}

export async function exitAccount():Promise<void>{
 const uid=auth.currentUser?.uid;
 await signOut(auth);
 if(uid)clearSessionDraftsForUser(uid);
}
export async function claimAccount(){
 const user=auth.currentUser;if(!user?.email||!user.emailVerified)throw Error('Confirme seu e-mail antes de acessar.');
 const email=normalizeEmail(user.email);const ref=doc(accessDb,'flowtaskAccounts',user.uid);
 return await runTransaction(accessDb,async tx=>{
  const existingProfile=await tx.get(ref);
  if(existingProfile.exists()){
   const saved=existingProfile.data() as AccountProfile;
   if(normalizeEmail(saved.email)!==email)throw Error('A conta autenticada não corresponde ao e-mail do cadastro. Contate o administrador.');
   if(!saved.active)throw Error('Seu cadastro está desativado. Solicite a reativação ao administrador.');
   return;
  }
  const now=new Date().toISOString();
  if(email===INITIAL_ADMIN_EMAIL){
   tx.set(ref,{id:user.uid,name:user.displayName||'Administrador inicial',email,role:'Administrador',canEditProcesses:true,processPermissions:['create','edit','delete','approve','transfer','view_financial'],department:INITIAL_DEPARTMENTS[0],departmentId:'initial-0',active:true,avatar:'',createdAt:now,updatedAt:now});
   if(email===INITIAL_ADMIN_EMAIL)INITIAL_DEPARTMENTS.forEach((name,i)=>tx.set(doc(accessDb,'flowtaskDepartments',`initial-${i}`),{id:`initial-${i}`,name,active:true}));
   return;
  }
  const inviteRef=doc(accessDb,'flowtaskInvitations',email);const invitation=await tx.get(inviteRef);
  const data=invitation.data() as AccessInvitation|undefined;
  if(!data){
   const requestRef=doc(accessDb,'flowtaskAccessRequests',user.uid);
   const pending=await tx.get(requestRef);
   if(pending.exists()&&pending.data().status==='rejected')throw Error('Sua solicitação de acesso foi recusada. Entre em contato com o administrador.');
   if(!pending.exists())tx.set(requestRef,{uid:user.uid,email,name:(user.displayName||email.split('@')[0]).slice(0,120),status:'pending',createdAt:now,updatedAt:now});
   return 'pending' as const;
  }
  if(!data.active)throw Error('Seu convite está desativado. Solicite a reativação ao administrador.');
  if(data.claimedUid&&data.claimedUid!==user.uid)throw Error('Este convite já foi vinculado a outra identidade. O administrador deve revisar o vínculo da conta.');
  tx.set(ref,{id:user.uid,name:data.name,email,role:data.role,canEditProcesses:data.canEditProcesses===true,processPermissions:data.processPermissions||[],department:data.department,departmentId:data.departmentId,jobTitle:data.jobTitle||'',active:true,avatar:'',createdAt:now,updatedAt:now});
  tx.update(inviteRef,{claimedUid:user.uid});
 });
}
export type AccessRequest={uid:string;email:string;name:string;status:'pending'|'approved'|'rejected';createdAt:string;updatedAt:string};
export const watchAccessRequests=(next:(items:AccessRequest[])=>void,error:(e:Error)=>void)=>onSnapshot(collection(accessDb,'flowtaskAccessRequests'),snapshot=>next(snapshot.docs.map(d=>d.data() as AccessRequest)),error);
export async function approveAccessRequest(request:AccessRequest,role:AccountProfile['role'],department:Department,permissions:AccountProfile['processPermissions']=[],jobTitle=''){
 if(request.status!=='pending')throw Error('Solicitação não está pendente.');
 await authorizeAccount({name:request.name,email:request.email,role,department:department.name,jobTitle,active:true,canEditProcesses:permissions.includes('edit'),processPermissions:permissions},[department]);
 await updateDoc(doc(accessDb,'flowtaskAccessRequests',request.uid),{status:'approved',updatedAt:new Date().toISOString()});
}
export const rejectAccessRequest=(request:AccessRequest)=>updateDoc(doc(accessDb,'flowtaskAccessRequests',request.uid),{status:'rejected',updatedAt:new Date().toISOString()});
export const watchProfile=(uid:string,next:(p:AccountProfile|null)=>void,error:(e:Error)=>void)=>onSnapshot(doc(accessDb,'flowtaskAccounts',uid),s=>next(s.exists()?s.data() as AccountProfile:null),error);
export const watchDepartments=(next:(d:Department[])=>void,error:(e:Error)=>void)=>onSnapshot(collection(accessDb,'flowtaskDepartments'),s=>next(s.docs.map(d=>d.data() as Department).filter(d=>!d.deletedAt)),error);
export const watchDirectory=(admin:boolean,department:string,next:(users:AccountProfile[])=>void,error:(e:Error)=>void,canTransfer=false)=>onSnapshot(admin?collection(accessDb,'flowtaskAccounts'):canTransfer?query(collection(accessDb,'flowtaskAccounts'),where('active','==',true)):query(collection(accessDb,'flowtaskAccounts'),where('department','==',department),where('active','==',true)),s=>next(s.docs.map(d=>d.data() as AccountProfile)),error);
export const watchInvitations=(next:(items:AccessInvitation[])=>void,error:(e:Error)=>void)=>onSnapshot(collection(accessDb,'flowtaskInvitations'),s=>next(s.docs.map(d=>d.data() as AccessInvitation)),error);
export async function authorizeAccount(data:Omit<AccessInvitation,'claimedUid'|'updatedAt'|'departmentId'>,departments:Department[]){
 validateAccount(data,departments);const email=normalizeEmail(data.email);
 await runTransaction(accessDb,async tx=>{const ref=doc(accessDb,'flowtaskInvitations',email);const existing=await tx.get(ref);if(existing.exists())throw Error('Este e-mail já foi cadastrado. Edite o cadastro existente.');tx.set(ref,{...data,departmentId:departments.find(d=>d.name===data.department&&d.active)!.id,name:data.name.trim(),jobTitle:(data.jobTitle||'').trim(),email,claimedUid:null,updatedAt:new Date().toISOString()});});
}
export type IdentityChangeMetadata={reason:string;protocol:'0'|'1';expectedUpdatedAt:string};
function validateIdentityChange(metadata:IdentityChangeMetadata){if(!metadata.reason.trim()||metadata.reason.trim().length>500)throw Error('Informe uma justificativa de até 500 caracteres.');}
export async function updateAccount(profile:AccountProfile,changes:Partial<Pick<AccountProfile,'name'|'role'|'department'|'jobTitle'|'active'|'canEditProcesses'|'processPermissions'>>,departments:Department[],metadata?:IdentityChangeMetadata){
 if(metadata)validateIdentityChange(metadata);
 const actor=auth.currentUser;if(!actor)throw Error('Sessão inválida.');
 if(changes.jobTitle!==undefined)changes={...changes,jobTitle:changes.jobTitle.trim()};
 await runTransaction(accessDb,async tx=>{
  const accountRef=doc(accessDb,'flowtaskAccounts',profile.id);
  const inviteRef=doc(accessDb,'flowtaskInvitations',profile.email);
  const account=await tx.get(accountRef);const invite=await tx.get(inviteRef);
  if(!account.exists())throw Error('Conta não encontrada.');
  const before=account.data() as AccountProfile;
  if(metadata&&before.updatedAt!==metadata.expectedUpdatedAt)throw Error('Cadastro alterado por outra pessoa. Reabra a edição.');
  const next={...before,...changes};validateAccount(next,departments);
  const departmentId=departments.find(d=>d.name===next.department&&d.active)!.id;
  if(actor.uid===profile.id&&(!next.active||next.role!=='Administrador'))throw Error('Não é permitido remover seu próprio acesso administrativo.');
  const patch={...changes,departmentId,updatedAt:new Date().toISOString()};
  tx.update(accountRef,patch);
  if(invite.exists())tx.update(inviteRef,{name:next.name,role:next.role,canEditProcesses:next.canEditProcesses===true,processPermissions:next.processPermissions||[],department:next.department,jobTitle:(next.jobTitle||'').trim(),departmentId,active:next.active,updatedAt:patch.updatedAt});
  if(metadata)tx.set(doc(collection(accessDb,'flowtaskIdentityAccessEvents')),{uid:profile.id,actor:actor.uid,reason:metadata.reason.trim(),protocol:metadata.protocol,before,after:{...before,...patch},at:serverTimestamp()});
 });
}
/** O cargo do administrador inicial é editável sem tocar no acesso protegido. */
export async function updateAccountJobTitle(profile:AccountProfile,jobTitle:string,metadata?:IdentityChangeMetadata){
 if(typeof jobTitle!=='string'||jobTitle.trim().length>120)throw Error('Informe um cargo com até 120 caracteres.');
 if(!metadata){await updateDoc(doc(accessDb,'flowtaskAccounts',profile.id),{jobTitle:jobTitle.trim(),updatedAt:new Date().toISOString()});return;}
 validateIdentityChange(metadata);const actor=auth.currentUser;if(!actor)throw Error('Sessão inválida.');
 await runTransaction(accessDb,async tx=>{
  const ref=doc(accessDb,'flowtaskAccounts',profile.id);const snapshot=await tx.get(ref);
  if(!snapshot.exists())throw Error('Conta não encontrada.');
  const before=snapshot.data() as AccountProfile;
  if(before.updatedAt!==metadata.expectedUpdatedAt)throw Error('Cadastro alterado. Reabra a edição.');
  const patch={jobTitle:jobTitle.trim(),updatedAt:new Date().toISOString()};
  tx.update(ref,patch);tx.set(doc(collection(accessDb,'flowtaskIdentityAccessEvents')),{uid:profile.id,actor:actor.uid,reason:metadata.reason.trim(),protocol:metadata.protocol,before,after:{...before,...patch},at:serverTimestamp()});
 });
}
/** Altera somente dados organizacionais do administrador inicial. A trava do
 * departamento é gravada junto do cadastro e do evento de auditoria. */
export async function updateProtectedAdministratorDetails(profile:AccountProfile,departmentId:string,jobTitle:string,metadata:IdentityChangeMetadata){
 validateIdentityChange(metadata);
 if(typeof jobTitle!=='string'||jobTitle.trim().length>120)throw Error('Informe um cargo com até 120 caracteres.');
 const actor=auth.currentUser;if(!actor)throw Error('Sessão inválida.');
 if(!departmentId)throw Error('Selecione um departamento ativo.');
 await runTransaction(accessDb,async tx=>{
  const ref=doc(accessDb,'flowtaskAccounts',profile.id);
  const departmentRef=doc(accessDb,'flowtaskDepartments',departmentId);
  const [snapshot,departmentSnapshot]=await Promise.all([tx.get(ref),tx.get(departmentRef)]);
  if(!snapshot.exists())throw Error('Conta não encontrada.');
  const before=snapshot.data() as AccountProfile;
  if(normalizeEmail(before.email)!==INITIAL_ADMIN_EMAIL||before.role!=='Administrador'||!before.active)throw Error('Administrador inicial inválido.');
  if(before.updatedAt!==metadata.expectedUpdatedAt)throw Error('Cadastro alterado. Reabra a edição.');
  const department=departmentSnapshot.data() as Department|undefined;
  if(!department||department.id!==departmentId||!department.active)throw Error('Selecione um departamento ativo.');
  const patch={department:department.name,departmentId,jobTitle:jobTitle.trim(),updatedAt:new Date().toISOString()};
  tx.update(ref,patch);
  tx.set(doc(accessDb,'flowtaskSettings','protectedAdministratorDepartment'),{uid:profile.id,departmentId});
  tx.set(doc(collection(accessDb,'flowtaskIdentityAccessEvents')),{uid:profile.id,actor:actor.uid,reason:metadata.reason.trim(),protocol:metadata.protocol,before,after:{...before,...patch},at:serverTimestamp()});
 });
}
export const setInvitationActive=(email:string,active:boolean)=>updateDoc(doc(accessDb,'flowtaskInvitations',email),{active,updatedAt:new Date().toISOString()});
export async function addDepartment(name:string){
 const existing=await getDocsFromServer(collection(accessDb,'flowtaskDepartments'));
 const clean=validateDepartmentName(name,existing.docs.map(d=>d.data() as Department));
 const id=crypto.randomUUID();await setDoc(doc(accessDb,'flowtaskDepartments',id),{id,name:clean,active:true});
}
export const setDepartmentActive=(department:Department,active:boolean)=>updateDoc(doc(accessDb,'flowtaskDepartments',department.id),{active});
async function departmentDependencies(department:Department){
 const [accounts,invites,participants]=await Promise.all([
  getDocsFromServer(query(collection(accessDb,'flowtaskAccounts'),where('departmentId','==',department.id))),
  getDocsFromServer(query(collection(accessDb,'flowtaskInvitations'),where('departmentId','==',department.id))),
  getDocsFromServer(collection(accessDb,'flowtaskParticipants')),
 ]);
 return {accounts:accounts.docs,invites:invites.docs,participants:participants.docs.filter(p=>departmentNameKey(String(p.data().department||''))===departmentNameKey(department.name))};
}
export async function renameDepartment(department:Department,name:string){
 const catalog=await getDocsFromServer(collection(accessDb,'flowtaskDepartments'));
 const clean=validateDepartmentName(name,catalog.docs.map(d=>d.data() as Department),department.id);
 const linked=await departmentDependencies(department);
 if(departmentProtected(department,linked.accounts.map(a=>a.data() as AccountProfile)))throw Error('Departamento do administrador principal protegido.');
 const refs=[...linked.accounts,...linked.invites,...linked.participants].map(d=>d.ref);
 if(refs.length>400)throw Error('Muitos vínculos para uma alteração atômica. Solicite manutenção administrativa.');
 await runTransaction(accessDb,async tx=>{
  const ref=doc(accessDb,'flowtaskDepartments',department.id);
  const [current,...records]=await Promise.all([tx.get(ref),...refs.map(r=>tx.get(r))]);
  if(!current.exists()||current.data().deletedAt||current.data().name!==department.name)throw Error('Departamento alterado. Atualize a lista.');
  if(records.some((r,i)=>!r.exists()||(i<linked.accounts.length+linked.invites.length?r.data()?.departmentId!==department.id:departmentNameKey(String(r.data()?.department||''))!==departmentNameKey(department.name))))throw Error('Vínculos alterados durante a edição. Tente novamente.');
  tx.update(ref,{name:clean});
  const now=new Date().toISOString();
  records.forEach(r=>tx.update(r.ref,{department:clean,updatedAt:now}));
 });
}
export async function deleteDepartment(department:Department){
 const actor=auth.currentUser;if(!actor)throw Error('Sessão inválida.');
 const linked=await departmentDependencies(department);
 if(departmentProtected(department,linked.accounts.map(a=>a.data() as AccountProfile)))throw Error('Departamento do administrador principal protegido.');
 if(linked.accounts.length||linked.invites.length||linked.participants.length)throw Error('Departamento possui usuários, convites ou participantes vinculados. Transfira ou desvincule os cadastros antes de excluir.');
 await runTransaction(accessDb,async tx=>{
  const ref=doc(accessDb,'flowtaskDepartments',department.id),current=await tx.get(ref);
  if(!current.exists()||current.data().deletedAt||current.data().name!==department.name)throw Error('Departamento alterado. Atualize a lista.');
  tx.update(ref,{active:false,deletedAt:new Date().toISOString(),deletedBy:actor.uid});
 });
}

/** Removes FLOWTASK authorization and invitation atomically. Firebase Auth identity requires privileged server-side deletion. */
export async function removeFlowtaskUser(profile:AccountProfile){
 const actor=auth.currentUser;
 if(!actor||!actor.emailVerified||!actor.email)throw Error('Entre com uma conta de administrador verificada.');
 const actorEmail=actor.email;
 if(normalizeEmail(profile.email)===INITIAL_ADMIN_EMAIL||actor.uid===profile.id)throw Error('O administrador principal e a própria conta não podem ser removidos.');
 await runTransaction(accessDb,async tx=>{
  const actorRef=doc(accessDb,'flowtaskAccounts',actor.uid);
  const actorSnap=await tx.get(actorRef);
  if(!actorSnap.exists()||actorSnap.data().active!==true||actorSnap.data().role!=='Administrador'||normalizeEmail(actorSnap.data().email)!==normalizeEmail(actorEmail))throw Error('Administrador sem autorização.');
  const accountRef=doc(accessDb,'flowtaskAccounts',profile.id);
  const inviteRef=doc(accessDb,'flowtaskInvitations',normalizeEmail(profile.email));
  const accountSnap=await tx.get(accountRef);
  const inviteSnap=await tx.get(inviteRef);
  if(!accountSnap.exists()||normalizeEmail(accountSnap.data().email)!==normalizeEmail(profile.email))throw Error('Cadastro não encontrado ou alterado.');
  tx.delete(accountRef);
  if(inviteSnap.exists())tx.delete(inviteRef);
 });
}

/** All destructive account operations are performed by Firebase Admin on the server. */
export type ManagedAccessTarget={
 kind:'account'|'invitation'|'request';
 email:string;
 uid?:string;
};
export async function removeManagedAccess(target:ManagedAccessTarget):Promise<void>{
 const callable=httpsCallable<ManagedAccessTarget,{deleted:boolean}>(getFunctions(auth.app),'removeManagedAccess');
 try{
  const response=await callable(target);
  if(response.data?.deleted!==true)throw Error('O serviço não confirmou a exclusão. Confira os registros de acesso, Authentication e auditoria antes de repetir a operação.');
 }catch(error){
  const code=(error as {code?:string})?.code;
  if(code==='functions/not-found'||code==='functions/unavailable'||code==='functions/internal'&&String((error as Error)?.message).includes('NOT_FOUND')){
   throw Error('O serviço de exclusão ainda não está disponível. Verifique a Cloud Function removeManagedAccess, a região e os logs antes de qualquer nova tentativa.');
  }
  if(code==='functions/internal')throw Error('O Firebase não concluiu a remoção. Verifique os logs da Cloud Function removeManagedAccess e se ela está publicada na região correta. Confira também se o cadastro administrativo possui departamento ativo. Não tente excluir novamente sem verificar o resultado.');
  if(code==='functions/permission-denied')throw Error('Sem permissão para remover este acesso. Confira seu perfil administrativo e o departamento ativo.');
  if(code==='functions/failed-precondition')throw Error((error as Error)?.message||'O cadastro precisa ser corrigido antes da remoção.');
  throw error;
 }
}

/** Auth SDK validates the old password directly; no passwords are stored in Firestore. */
export async function changeOwnUsernamePassword(currentPassword:string,newPassword:string):Promise<void>{
 const user=auth.currentUser;
 if(!user?.email||!usernameFromAuthEmail(user.email))throw Error('Disponível apenas para contas com nome de usuário.');
 if(!strongUsernamePassword(newPassword))throw Error('Nova senha deve ter 12 a 128 caracteres com maiúscula, minúscula, número e símbolo.');
 if(currentPassword===newPassword)throw Error('Escolha uma senha diferente da atual.');
 await reauthenticateWithCredential(user,EmailAuthProvider.credential(user.email,currentPassword));
 await updatePassword(user,newPassword);
}
