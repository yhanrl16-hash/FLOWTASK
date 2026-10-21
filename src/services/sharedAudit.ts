import {collection,doc,onSnapshot,addDoc,setDoc,serverTimestamp} from 'firebase/firestore';
import {accessDb} from './accountAccess';

export type AuditEvent={id:string;processNumber:string;taskId:string;user:string;action:string;previousValue:string;newValue:string;timestamp:string;details?:string};
export const auditSettingsRef=doc(accessDb,'flowtaskSettings','audit');
export function watchAuditEnabled(next:(enabled:boolean)=>void,fail:(e:Error)=>void){
 return onSnapshot(auditSettingsRef,s=>next(s.exists()?s.data().enabled===true:false),fail);
}
export async function setAuditEnabled(enabled:boolean){
 await setDoc(auditSettingsRef,{enabled,updatedAt:new Date().toISOString()});
}
export function watchAuditEvents(next:(events:AuditEvent[])=>void,fail:(e:Error)=>void){
 return onSnapshot(collection(accessDb,'flowtaskAuditEvents'),s=>next(s.docs.map(d=>({...(d.data() as Omit<AuditEvent,'id'>),id:d.id}))),fail);
}
export async function recordAuditEvent(event:Omit<AuditEvent,'id'>){
 await addDoc(collection(accessDb,'flowtaskAuditEvents'),{...event,createdAt:serverTimestamp()});
}

export type ArchivedProcess={id:string;task:import('../types').ProcessTask;deletedBy:string;deletedAt:string};
export function watchArchivedProcesses(next:(items:ArchivedProcess[])=>void,fail:(e:Error)=>void){return onSnapshot(collection(accessDb,'flowtaskDeletedProcesses'),snap=>next(snap.docs.map(d=>({...(d.data() as Omit<ArchivedProcess,'id'>),id:d.id}))),fail);}
