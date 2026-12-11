import React,{useEffect,useState,useRef} from 'react';
import type {ProcessTask} from '../types';
import {useAccess} from './AccessGate';
import {canEditProcess} from '../services/accessPolicy';
import {standardTaskName} from '../utils/processIdentity';
import {changeProcessIdentity,normalizeTaskNameOnOpen,populateProcessExportKeyOnOpen} from '../services/processIdentity';
import {withMissingProcessExportKey} from '../utils/processExportKey';
export function useAutomaticTaskName(task:ProcessTask){
 const {profile}=useAccess();
 const attempted=useRef('');
 const expected=standardTaskName(task);
 const keyAttempt=useRef('');
 const needsKey=withMissingProcessExportKey(task,'','')!==task;
 useEffect(()=>{
  if(!profile||!canEditProcess(profile)||!needsKey)return;
  const signature=JSON.stringify([task.id,task.enterprise,task.customFields]);
  if(keyAttempt.current===signature)return;
  keyAttempt.current=signature;
  void populateProcessExportKeyOnOpen(task.id,profile).catch(error=>{keyAttempt.current='';console.warn('Geração automática da CHAVE não confirmada',error);});
 },[profile,task.id,task.enterprise,task.customFields,needsKey]);
 useEffect(()=>{
  if(!profile||!canEditProcess(profile)||!task.clientId||!task.clientName||!task.quadra||!task.lote||!expected||expected.length>500||expected===task.taskName)return;
  const key=JSON.stringify([task.id,task.taskName,expected]);
  if(attempted.current===key)return;
  attempted.current=key;
  void normalizeTaskNameOnOpen(task.id,profile).catch(error=>console.warn('Padronização automática do nome não confirmada',error));
 },[profile,task.id,task.taskName,task.clientId,task.clientName,task.quadra,task.lote,expected]);
}
export function ProcessIdentityEditor({task,onSaved}:{task:ProcessTask;onSaved?:(task:ProcessTask)=>void}){
 const {profile}=useAccess();
 const baseline=useRef({name:task.taskName,number:task.processNumber});
 const [open,setOpen]=useState(false),[name,setName]=useState(task.taskName),[number,setNumber]=useState(task.processNumber),[busy,setBusy]=useState(false),[message,setMessage]=useState('');
 useEffect(()=>{setName(task.taskName);setNumber(task.processNumber);baseline.current={name:task.taskName,number:task.processNumber};},[task.id,task.taskName,task.processNumber]);
 const save=async(reset=false)=>{setBusy(true);setMessage('');try{const updated=await changeProcessIdentity(task.id,{taskName:name,processNumber:number,expectedName:baseline.current.name,expectedNumber:baseline.current.number,reset},profile);setName(updated.taskName);setNumber(updated.processNumber);baseline.current={name:updated.taskName,number:updated.processNumber};onSaved?.(updated);setMessage(reset?'Padrão restaurado.':'Nomes salvos.');}catch(error){setMessage(error instanceof Error?error.message:String(error));}finally{setBusy(false);}};
 return <section aria-label="Editar nomes do processo" className="mb-2 rounded-lg border border-indigo-100 bg-white p-2">
  <div className="flex flex-wrap gap-2"><button type="button" disabled={!canEditProcess(profile)||busy} onClick={()=>setOpen(!open)} className="rounded border px-3 py-1.5 text-xs font-bold text-indigo-700">Editar nome e número</button></div>
  {open&&<div className="mt-2 grid gap-2 sm:grid-cols-[minmax(0,1fr)_14rem_auto]">
   <label className="min-w-0 text-xs">Nome da tarefa / processo<textarea rows={2} maxLength={500} value={name} onChange={e=>setName(e.target.value)} className="mt-1 w-full rounded border p-2 text-sm"/></label>
   <label className="text-xs">Identificador do processo<input maxLength={80} value={number} onChange={e=>setNumber(e.target.value)} className="mt-1 w-full rounded border p-2 text-sm"/></label>
   <button type="button" disabled={busy||!canEditProcess(profile)} onClick={()=>void save()} className="self-end rounded bg-indigo-700 px-3 py-2 text-xs font-bold text-white disabled:opacity-40">Salvar nomes</button>
  </div>}
  {message&&<p role="status" className="mt-1 text-xs text-indigo-900">{message}</p>}
 </section>;
}
