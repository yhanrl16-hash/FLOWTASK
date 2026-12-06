import {useCallback,useEffect,useRef,useState} from 'react';
import type {Dispatch,SetStateAction} from 'react';
import {draftStorageKey,readSessionDraft,writeSessionDraft} from './useSessionDraftState';
const EVENT='flowtask:flow-preference-change';
const SCOPE='flow-intelligence';
/** Share the existing session-only preference across simultaneously mounted
 * Flow Intelligence sections. No new storage, Firestore writes or rule execution. */
export function useSharedFlowPreference<T>(uid:string,field:string,initial:T):[T,Dispatch<SetStateAction<T>>]{
 const fallback=useRef(initial);
 const key=draftStorageKey(uid,SCOPE,field);
 const [value,setValue]=useState<T>(()=>readSessionDraft(uid,SCOPE,field,initial));
 const latest=useRef(value);
 useEffect(()=>{
  const stored=readSessionDraft(uid,SCOPE,field,fallback.current);
  latest.current=stored;setValue(stored);
  const receive=(event:Event)=>{
   const detail=(event as CustomEvent<{key:string;value:T}>).detail;
   if(detail?.key!==key)return;
   latest.current=detail.value;setValue(detail.value);
  };
  window.addEventListener(EVENT,receive);
  return()=>window.removeEventListener(EVENT,receive);
 },[uid,field,key]);
 const update=useCallback<Dispatch<SetStateAction<T>>>(next=>{
  const current=latest.current;
  const resolved=typeof next==='function'?(next as (old:T)=>T)(current):next;
  latest.current=resolved;setValue(resolved);
  writeSessionDraft(uid,SCOPE,field,resolved);
  if(typeof window!=='undefined')window.dispatchEvent(new CustomEvent(EVENT,{detail:{key,value:resolved}}));
 },[uid,field,key]);
 return [value,update];
}
