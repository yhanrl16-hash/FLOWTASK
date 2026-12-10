import {collection,doc,onSnapshot,serverTimestamp,runTransaction,query,where,getDocFromServer} from 'firebase/firestore';
import {accessDb} from './accountAccess';
import type {AccountProfile} from './accessPolicy';
import {watchWorkflowParticipants} from './workflowParticipants';
import {buildAssigneeDirectory,type AssigneeDirectoryEntry} from '../utils/processAssigneeRouting';
import type {WorkflowParticipant} from '../utils/workflowParticipants';
import {PAYMENT_RESPONSIBILITY_ROWS,type PaymentResponsibility} from '../content/paymentResponsibilities';

/** Official active login accounts; independent of the operational participant directory. */
export function watchPaymentResponsibilityAccounts(onChange:(users:AccountProfile[])=>void,onError:(error:Error)=>void){
 return onSnapshot(query(collection(accessDb,'flowtaskAccounts'),where('active','==',true)),{includeMetadataChanges:true},snapshot=>{
  if(snapshot.metadata.fromCache||snapshot.metadata.hasPendingWrites)return;
  onChange(snapshot.docs.map(entry=>({...entry.data() as AccountProfile,id:entry.id})).filter(user=>user.active===true));
 },onError);
}
export type PaymentResponsibilityPerson=AssigneeDirectoryEntry&{email?:string};
/** Reuse both official Identity Manager sources. Do not infer or overwrite
 * assignments while either source is unconfirmed. */
export function watchPaymentResponsibilityDirectory(onChange:(people:PaymentResponsibilityPerson[])=>void,onError:(error:Error)=>void){
 let accounts:AccountProfile[]|undefined,participants:WorkflowParticipant[]|undefined,stopped=false;
 const publish=()=>{
  if(stopped||!accounts||!participants)return;
  const byId=new Map(accounts.map(account=>[account.id,account.email]));
  onChange(buildAssigneeDirectory(accounts,participants.filter(p=>p.active===true&&!p.deletedAt)).filter(p=>p.active===true).map(p=>({...p,email:byId.get(p.id)})));
 };
 const stopAccounts=watchPaymentResponsibilityAccounts(users=>{accounts=users;publish();},error=>{accounts=undefined;if(!stopped)onError(error);});
 const stopParticipants=watchWorkflowParticipants(items=>{participants=items;publish();},error=>{participants=undefined;if(!stopped)onError(error);},true);
 return ()=>{stopped=true;stopAccounts();stopParticipants();};
}
const refs=collection(accessDb,'flowtaskPaymentResponsibilities');
const ids=new Set(PAYMENT_RESPONSIBILITY_ROWS.map(row=>row.id));
export function watchPaymentResponsibilities(onChange:(rows:Record<string,PaymentResponsibility>)=>void,onError:(error:Error)=>void){
 return onSnapshot(refs,{includeMetadataChanges:true},snapshot=>{
  if(snapshot.metadata.fromCache||snapshot.metadata.hasPendingWrites)return;
  const rows:Record<string,PaymentResponsibility>={};
  for(const entry of snapshot.docs){
   const d=entry.data();
   if(!ids.has(entry.id)||typeof d.responsibleId!=='string'||typeof d.updatedBy!=='string')continue;
   rows[entry.id]={responsibleId:d.responsibleId,updatedBy:d.updatedBy,updatedAt:d.updatedAt?.toDate?.()?.toISOString()||''};
  }
  onChange(rows);
 },onError);
}
/** Update the selected companies together; reject stale assignments rather than
 * overwriting edits made in another session. */
export async function savePaymentResponsibilityGroup(companyIds:readonly string[],responsibleId:string,uid:string,expected:Record<string,PaymentResponsibility>){
 const unique=[...new Set(companyIds)];
 if(!unique.length||unique.some(id=>!ids.has(id))||!uid||typeof responsibleId!=='string'||responsibleId.length>128)throw Error('Vínculo inválido.');
 await runTransaction(accessDb,async tx=>{
  const docs=unique.map(id=>doc(refs,id));
  const snapshots=await Promise.all(docs.map(ref=>tx.get(ref)));
  snapshots.forEach((snap,i)=>{
   const before=expected[unique[i]],current=snap.data();
   if(snap.exists()!==Boolean(before)||current&&(current.responsibleId!==before?.responsibleId||current.updatedBy!==before?.updatedBy||current.updatedAt?.toDate?.()?.toISOString()!==before?.updatedAt))
    throw Error('Os vínculos mudaram em outra sessão. Atualize e confira antes de salvar.');
  });
  for(const ref of docs)tx.set(ref,{responsibleId,updatedBy:uid,updatedAt:serverTimestamp()});
 });
 const confirmed=await Promise.all(unique.map(id=>getDocFromServer(doc(refs,id))));
 const result:Record<string,PaymentResponsibility>={};
 for(const snap of confirmed){
  const data=snap.data(),updatedAt=data?.updatedAt?.toDate?.()?.toISOString();
  if(!snap.exists()||data?.responsibleId!==responsibleId||data?.updatedBy!==uid||!updatedAt)throw Error('Não foi possível confirmar o vínculo no servidor. Atualize e confira antes de repetir.');
  result[snap.id]={responsibleId:data.responsibleId,updatedBy:data.updatedBy,updatedAt};
 }
 return result;
}
