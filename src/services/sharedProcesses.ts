import {collection,deleteDoc,doc,getDocs,onSnapshot,setDoc,writeBatch} from 'firebase/firestore';
import {accessDb} from './accountAccess';
import type {ProcessTask} from '../types';

const processes=collection(accessDb,'flowtaskProcesses');
const clean=(task:ProcessTask):ProcessTask=>JSON.parse(JSON.stringify(task));
export function watchSharedProcesses(next:(tasks:ProcessTask[])=>void,fail:(error:Error)=>void){
 return onSnapshot(processes,snapshot=>{
  next(snapshot.docs.flatMap(d=>{
   const data=d.data();
   return data.task && typeof data.task.id==='string'?[data.task as ProcessTask]:[];
  }));
 },fail);
}
export async function saveSharedProcess(task:ProcessTask){
 await setDoc(doc(processes,task.id),{task:clean(task),updatedAt:new Date().toISOString()});
}
export async function deleteSharedProcess(id:string){await deleteDoc(doc(processes,id));}
export async function migrateLocalProcesses(tasks:ProcessTask[]){
 const snapshot=await getDocs(processes);
 const ids=new Set(snapshot.docs.map(d=>d.id));
 const unique=Array.from(new Map(tasks.filter(t=>t.id).map(t=>[t.id,t])).values());
 const missing=unique.filter(t=>!ids.has(t.id));
 for(let i=0;i<missing.length;i+=300){
  const batch=writeBatch(accessDb);
  for(const task of missing.slice(i,i+300))batch.set(doc(processes,task.id),{task:clean(task),updatedAt:new Date().toISOString()});
  await batch.commit();
 }
 return {added:missing.length,skipped:unique.length-missing.length};
}
