import React,{useEffect,useState} from 'react';
import type {ProcessTask} from '../types';
import {useAccess} from './AccessGate';
import {canEditProcess} from '../services/accessPolicy';

const PATH_KEY='CAMINHO DO PROCESSO';

export function ProcessFolderPathEditor({task,onUpdateTask}:{task:ProcessTask;onUpdateTask:(task:ProcessTask)=>boolean|void}){
 const {profile}=useAccess();
 const [path,setPath]=useState(task.customFields?.[PATH_KEY]||'');
 const [message,setMessage]=useState('');
 const [busy,setBusy]=useState(false);
 useEffect(()=>{setPath(task.customFields?.[PATH_KEY]||'');setMessage('');},[task.id,task.customFields?.[PATH_KEY]]);
 const save=()=>{
  if(!canEditProcess(profile)||busy)return;
  const value=path.trim();
  setBusy(true);setMessage('');
  const previous=task.customFields?.[PATH_KEY]||'';
  const stamp=new Date().toISOString();
  const updated:ProcessTask={
   ...task,
   customFields:{...(task.customFields||{}),[PATH_KEY]:value},
   customFieldLabels:{...(task.customFieldLabels||{}),[PATH_KEY]:'Caminho do processo'},
   auditLogs:[{
    id:'aud-folder-path-'+Date.now(),taskId:task.id,processNumber:task.processNumber,
    timestamp:stamp,user:profile?.name||'Usuário',action:'Caminho do processo atualizado',
    previousValue:previous,newValue:value||'Não cadastrado'
   },...(task.auditLogs||[])]
  };
  try{
   const result=onUpdateTask(updated);
   if(result===false){setMessage('Não foi possível salvar. Verifique suas permissões.');return;}
   setMessage('Caminho salvo no processo.');
  }catch(error){setMessage(error instanceof Error?error.message:'Falha ao salvar o caminho.');}
  finally{setBusy(false);}
 };
 return <section aria-label="Caminho da pasta do processo" className="rounded-lg border border-cyan-200 bg-cyan-50/60 p-3">
  <label className="block text-xs font-bold text-slate-800" htmlFor="process-folder-path">Caminho da pasta / diretório do processo</label>
  <div className="mt-1 flex flex-wrap gap-2">
   <input id="process-folder-path" type="text" maxLength={1000} value={path} disabled={!canEditProcess(profile)||busy} onChange={e=>setPath(e.target.value)} onKeyDown={e=>{if(e.key==='Enter'){e.preventDefault();save();}}} placeholder="Ex.: \\\\servidor\\Processos\\2026\\Distratos\\..." className="min-w-0 flex-1 rounded-md border border-slate-300 bg-white px-3 py-2 text-sm disabled:bg-slate-100"/>
   <button type="button" disabled={!canEditProcess(profile)||busy} onClick={save} className="rounded-md bg-cyan-700 px-4 py-2 text-xs font-bold text-white disabled:opacity-50">{busy?'Salvando...':'Salvar caminho'}</button>
  </div>
  <p className="mt-1 text-[11px] text-slate-600">O caminho ficará vinculado a este processo e será exibido no resumo de aprovação.</p>
  {message&&<p role="status" className="mt-1 text-xs font-semibold text-cyan-900">{message}</p>}
 </section>;
}
