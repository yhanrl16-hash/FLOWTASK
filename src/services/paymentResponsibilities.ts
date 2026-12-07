import {collection,doc,onSnapshot,serverTimestamp,runTransaction} from 'firebase/firestore';
import {accessDb} from './accountAccess';
import {PAYMENT_RESPONSIBILITY_ROWS,type PaymentResponsibility} from '../content/paymentResponsibilities';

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
}
