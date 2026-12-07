import {collection,doc,onSnapshot,serverTimestamp,setDoc} from 'firebase/firestore';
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
export async function savePaymentResponsibility(companyId:string,responsibleId:string,uid:string){
 if(!ids.has(companyId)||!uid||typeof responsibleId!=='string'||responsibleId.length>128)throw Error('Vínculo inválido.');
 await setDoc(doc(refs,companyId),{responsibleId,updatedBy:uid,updatedAt:serverTimestamp()});
}
