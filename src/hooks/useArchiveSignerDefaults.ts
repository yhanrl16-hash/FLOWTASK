import {useState} from 'react';
import {readArchiveSignerDefaults,saveArchiveSignerDefaults,type ArchiveSignerDestination} from '../utils/archiveSignerDefaults';
import type {ArchiveReportSelection} from '../utils/archiveReport';
const browserStorage=()=>{try{return typeof window==='undefined'?undefined:window.localStorage;}catch{return undefined;}};
/** Store only directory identifiers, scoped to the current account and destination. */
export function useArchiveSignerDefaults(userId:string,destination:ArchiveSignerDestination){
 const [selection,setSelection]=useState<ArchiveReportSelection>(()=>readArchiveSignerDefaults(browserStorage(),userId,destination));
 const [storageError,setStorageError]=useState(false);
 const update=(field:keyof ArchiveReportSelection,value:string)=>{
  const next={...selection,[field]:value||undefined};
  setSelection(next);
  if(userId)setStorageError(!saveArchiveSignerDefaults(browserStorage(),userId,destination,next));
 };
 return {selection,update,storageError};
}
