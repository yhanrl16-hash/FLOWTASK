import {collection,doc,documentId,getDocFromServer,getDocsFromServer,onSnapshot,query,where,runTransaction} from 'firebase/firestore';
import {accessDb} from './accountAccess';
import {canEditProcess,type AccountProfile} from './accessPolicy';
import {validateWorkflowParticipant,selectWorkflowParticipants,withWorkflowParticipants,workflowAccountReference,type WorkflowParticipant,type WorkflowFunction} from '../utils/workflowParticipants';
import type {ProcessTask} from '../types';
const participants=collection(accessDb,'flowtaskParticipants');
/** Mesmo cadastro oficial utilizado no Identity Manager e nas assinaturas. */
export async function readWorkflowParticipantFromServer(id:string):Promise<WorkflowParticipant|undefined>{
 const snapshot=await getDocFromServer(doc(participants,id));
 return snapshot.exists()?{...(snapshot.data() as WorkflowParticipant),id}:undefined;
}
export const watchWorkflowParticipants=(next:(items:WorkflowParticipant[])=>void,error:(error:Error)=>void,confirmedOnly=false)=>onSnapshot(participants,{includeMetadataChanges:true},snapshot=>{
 if(confirmedOnly&&(snapshot.metadata.fromCache||snapshot.metadata.hasPendingWrites))return;
 next(snapshot.docs.map(d=>({...d.data() as WorkflowParticipant,id:d.id})).filter(p=>!p.deletedAt));
},error);
export async function readWorkflowParticipantsFromServer():Promise<WorkflowParticipant[]>{
 const snapshot=await getDocsFromServer(participants);
 return snapshot.docs.map(d=>({...d.data() as WorkflowParticipant,id:d.id})).filter(p=>!p.deletedAt);
}
export async function saveWorkflowParticipant(input:Pick<WorkflowParticipant,'id'|'name'|'department'|'jobTitle'|'functions'|'active'|'linkedUserId'>,actor:AccountProfile){
 if(!actor.active||actor.role!=='Administrador')throw Error('Somente administradores podem cadastrar ou vincular participantes.');
 const now=new Date().toISOString();
 await runTransaction(accessDb,async tx=>{
  const ref=doc(participants,input.id),current=await tx.get(ref);
  if(input.linkedUserId){
   const account=await tx.get(doc(accessDb,'flowtaskAccounts',input.linkedUserId));
   if(!account.exists()||account.data().active!==true)throw Error('Selecione uma conta real e ativa para o vínculo.');
  }
  const prior=current.exists()?current.data() as WorkflowParticipant:undefined;
  if(prior?.deletedAt)throw Error('Este participante foi excluído. Cadastre uma nova referência, se necessário.');
  const value:WorkflowParticipant={id:input.id,active:input.active,linkedUserId:input.linkedUserId,name:input.name.trim(),department:input.department.trim(),...(input.jobTitle!==undefined?{jobTitle:input.jobTitle.trim()}:prior?.jobTitle!==undefined?{jobTitle:prior.jobTitle}:{}),functions:[...input.functions],createdAt:prior?.createdAt||now,createdBy:prior?.createdBy||actor.id,updatedAt:now};
  validateWorkflowParticipant(value);
  tx.set(ref,value);
 });
}
/** Exclusão lógica irreversível no catálogo: não altera processos nem a conta vinculada. */
export async function deleteWorkflowParticipant(id:string,expectedUpdatedAt:string,actor:AccountProfile){
 if(!actor.active||actor.role!=='Administrador')throw Error('Somente administradores podem excluir participantes.');
 if(!id||id.includes('/'))throw Error('Identificador inválido.');
 await runTransaction(accessDb,async tx=>{
  const ref=doc(participants,id),snapshot=await tx.get(ref);
  if(!snapshot.exists())throw Error('Participante não encontrado.');
  const current=snapshot.data() as WorkflowParticipant;
  if(current.deletedAt)return;
  if(current.updatedAt!==expectedUpdatedAt)throw Error('O cadastro mudou. Reabra a exclusão e confira os dados.');
  const now=new Date().toISOString();
  tx.update(ref,{active:false,linkedUserId:'',deletedAt:now,deletedBy:actor.id,updatedAt:now});
 });
}
/** Atualiza somente o cargo, sem sobrescrever responsabilidades ou criar uma conta. */
export async function updateWorkflowParticipantJobTitle(id:string,jobTitle:string,actor:AccountProfile){
 if(!actor.active||actor.role!=='Administrador')throw Error('Somente administradores podem vincular cargos.');
 const title=jobTitle.trim();
 if(title.length>120)throw Error('Cargo inválido.');
 await runTransaction(accessDb,async tx=>{
  const ref=doc(participants,id),snapshot=await tx.get(ref);
  if(!snapshot.exists())throw Error('Participante não encontrado.');
  const current=snapshot.data() as WorkflowParticipant;
  if(!current.active)throw Error('Selecione um participante ativo.');
  const updated={...current,jobTitle:title,updatedAt:new Date().toISOString()};
  validateWorkflowParticipant(updated);
  tx.update(ref,{jobTitle:updated.jobTitle,updatedAt:updated.updatedAt});
 });
}
export async function assignWorkflowParticipants(processId:string,ids:Partial<Record<WorkflowFunction,string>>,actor:AccountProfile){
 if(!canEditProcess(actor))throw Error('Sem permissão para editar responsáveis do processo.');
 // The official active directory is readable across departments via a constrained list query.
 // Do not widen individual account read permissions to support operational assignments.
 const accountIds=[...new Set(Object.values(ids).filter((id):id is string=>typeof id==='string'&&id.startsWith('account:')).map(id=>id.slice(8)))];
 if(accountIds.some(id=>!id||id.includes('/'))||accountIds.length>10)throw Error('Identificadores de contas inválidos.');
 const accountDirectory=accountIds.length?(await getDocsFromServer(query(collection(accessDb,'flowtaskAccounts'),where('active','==',true),where(documentId(),'in',accountIds)))).docs.map(r=>workflowAccountReference({...r.data() as AccountProfile,id:r.id})):[];
 return runTransaction(accessDb,async tx=>{
  const ref=doc(accessDb,'flowtaskProcesses',processId),snapshot=await tx.get(ref);
  if(!snapshot.exists())throw Error('O processo foi excluído em outra sessão.');
  const chosen=[...new Set(Object.values(ids).filter(Boolean))];
  const records=await Promise.all(chosen.map(async id=>{
   if(!id)return undefined;
   if(id.startsWith('account:'))return accountDirectory.find(account=>account.id===id);
   const r=await tx.get(doc(participants,id));return r.exists()?{...r.data() as WorkflowParticipant,id}:undefined;
  }));
  const directory=records.filter((r):r is WorkflowParticipant=>r!==undefined);
  const selection=selectWorkflowParticipants(ids,directory,(snapshot.data().task as ProcessTask).workflowParticipants);
  const updated=withWorkflowParticipants(snapshot.data().task as ProcessTask,selection,actor,new Date().toISOString());
  tx.update(ref,{task:JSON.parse(JSON.stringify(updated)),updatedAt:new Date().toISOString()});
  return updated;
 });
}
