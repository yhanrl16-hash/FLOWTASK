import {doc,onSnapshot,setDoc} from 'firebase/firestore';
import {accessDb} from './accountAccess';
import {DEFAULT_SLA_WORK_SCHEDULE,normalizeSlaWorkSchedule,setActiveSlaWorkSchedule,type SlaWorkSchedule} from '../utils/slaWorkSchedule';
const ref=doc(accessDb,'flowtaskSettings','slaWorkSchedule');
export function watchSlaWorkSchedule(onChange:(schedule:SlaWorkSchedule)=>void,onError:(error:Error)=>void){
 return onSnapshot(ref,snapshot=>{const schedule=snapshot.exists()?normalizeSlaWorkSchedule(snapshot.data().schedule):DEFAULT_SLA_WORK_SCHEDULE;setActiveSlaWorkSchedule(schedule);onChange(schedule);},onError);
}
export async function saveSlaWorkSchedule(schedule:SlaWorkSchedule,actorId:string){
 if(!actorId.trim())throw new Error('Usuário não identificado.');
 const normalized=normalizeSlaWorkSchedule(schedule);
 await setDoc(ref,{schedule:normalized,updatedAt:new Date().toISOString(),updatedBy:actorId});
 setActiveSlaWorkSchedule(normalized);return normalized;
}
