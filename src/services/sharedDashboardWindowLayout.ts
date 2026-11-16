import {doc,onSnapshot,setDoc} from 'firebase/firestore';
import {accessDb} from './accountAccess';
import {normalizeDashboardWindowLayout,type DashboardWindowLayout} from '../utils/dashboardWindowLayout';

const layoutRef=doc(accessDb,'flowtaskSettings','dashboardLayout');

/** O documento é global: todos os usuários veem exatamente as posições definidas pelo administrador. */
export function watchSharedDashboardWindowLayout(
 onChange:(layout:DashboardWindowLayout)=>void,
 onError:(error:Error)=>void
){
 return onSnapshot(layoutRef,{includeMetadataChanges:true},snapshot=>{
  if(snapshot.metadata.fromCache||snapshot.metadata.hasPendingWrites)return;
  onChange(normalizeDashboardWindowLayout(snapshot.exists()?snapshot.data().windows:null));
 },onError);
}

export async function saveSharedDashboardWindowLayout(layout:DashboardWindowLayout,adminUid:string){
 if(!adminUid)throw new Error('Administrador não autenticado.');
 const windows=normalizeDashboardWindowLayout(layout);
 await setDoc(layoutRef,{windows,updatedAt:new Date().toISOString(),updatedBy:adminUid});
}
