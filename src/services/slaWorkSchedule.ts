import {collection,doc,onSnapshot,setDoc,runTransaction,serverTimestamp} from 'firebase/firestore';
import {accessDb} from './accountAccess';
import {DEFAULT_SLA_WORK_SCHEDULE,normalizeSlaWorkSchedule,setActiveSlaWorkSchedule,saturdayAccessKey,setSlaSaturdayAccesses,type SlaWorkSchedule} from '../utils/slaWorkSchedule';
const ref=doc(accessDb,'flowtaskSettings','slaWorkSchedule');
export function watchSlaWorkSchedule(onChange:(schedule:SlaWorkSchedule)=>void,onError:(error:Error)=>void){
 return onSnapshot(ref,{includeMetadataChanges:true},snapshot=>{if(snapshot.metadata.fromCache||snapshot.metadata.hasPendingWrites)return;const schedule=snapshot.exists()?normalizeSlaWorkSchedule(snapshot.data().schedule):DEFAULT_SLA_WORK_SCHEDULE;setActiveSlaWorkSchedule(schedule);onChange(schedule);},onError);
}
export async function saveSlaWorkSchedule(schedule:SlaWorkSchedule,actorId:string){
 if(!actorId.trim())throw new Error('Usuário não identificado.');
 const normalized=normalizeSlaWorkSchedule(schedule);
 await setDoc(ref,{schedule:normalized,updatedAt:new Date().toISOString(),updatedBy:actorId});
 setActiveSlaWorkSchedule(normalized);return normalized;
}

const saturdayCollection=collection(accessDb,'flowtaskSlaSaturdayAccesses');
/** Ignore cache and local pending writes: only the first server-confirmed access changes SLA. */
export function watchSlaSaturdayAccesses(onChange:()=>void,onError:(error:Error)=>void){
 return onSnapshot(saturdayCollection,{includeMetadataChanges:true},snapshot=>{
  if(snapshot.metadata.fromCache||snapshot.metadata.hasPendingWrites)return;
  setSlaSaturdayAccesses(snapshot.docs.flatMap(d=>{
   const at=d.data().firstAccessAt;
   return typeof at?.toMillis==='function'?[{day:d.id,firstAccessAt:at.toMillis()}]:[];
  }));
  onChange();
 },onError);
}
export async function registerSlaSaturdayAccess(actorId:string,now=new Date()){
 const day=saturdayAccessKey(now);
 if(!day||!actorId)return;
 const ref=doc(saturdayCollection,day);
 await runTransaction(accessDb,async tx=>{
  const snapshot=await tx.get(ref);
  if(!snapshot.exists())tx.set(ref,{firstAccessAt:serverTimestamp(),registeredBy:actorId});
 });
}
