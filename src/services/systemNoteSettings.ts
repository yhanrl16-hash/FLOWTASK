import React from 'react';
import {doc,onSnapshot,setDoc} from 'firebase/firestore';
import {accessDb} from './accountAccess';
import {BUILT_IN_NOTE_TEMPLATES,mergeNoteTemplates,storedNoteTemplates,type SystemNoteTemplate} from '../utils/systemNoteTemplates';

const reference=()=>doc(accessDb,'flowtaskSettings','systemNotes');

/** Leitura compartilhada. Sem documento ou sem permissão, valem os modelos originais. */
export function useSystemNoteTemplates(){
 const [state,setState]=React.useState<{templates:readonly SystemNoteTemplate[];ready:boolean;error:string}>({templates:BUILT_IN_NOTE_TEMPLATES,ready:false,error:''});
 React.useEffect(()=>onSnapshot(reference(),{includeMetadataChanges:true},snapshot=>{
  if(snapshot.metadata.fromCache||snapshot.metadata.hasPendingWrites)return;
  setState({templates:mergeNoteTemplates(snapshot.exists()?snapshot.data().templates:[]),ready:true,error:''});
 },error=>setState(old=>({...old,ready:false,error:error.message}))),[]);
 return state;
}

/** Autorização real nas regras do Firestore: somente administradores gravam. */
export async function saveSystemNoteTemplates(templates:readonly SystemNoteTemplate[],adminUid:string){
 if(!adminUid)throw new Error('Administrador não autenticado.');
 const stored=storedNoteTemplates(templates);
 if(stored.length>60)throw new Error('Limite de 60 modelos de nota atingido.');
 await setDoc(reference(),{templates:JSON.parse(JSON.stringify(stored)),updatedAt:new Date().toISOString(),updatedBy:adminUid});
}
