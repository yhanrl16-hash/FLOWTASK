import React,{useEffect,useState} from 'react';
import {folderProtocolUrl,normalizeWindowsFolderPath} from '../utils/windowsFolderLink';
import type {ProcessTask} from '../types';
import {useAccess} from './AccessGate';
import {canEditProcess} from '../services/accessPolicy';
import {PROCESS_FOLDER_PATH_KEY as PATH_KEY,PROCESS_FOLDER_PATH_COMMENT_PREFIX as COMMENT_PREFIX,savedProcessFolderPath,synchronizeFolderPathPending,requiresProcessFolderPath} from '../utils/processFolderPathPending';


export function ProcessFolderPathEditor({task,onUpdateTask}:{task:ProcessTask;onUpdateTask:(task:ProcessTask)=>boolean|void}){
 const {profile}=useAccess();
 const savedPath=()=>savedProcessFolderPath(task);
 const [path,setPath]=useState(savedPath());
 const [message,setMessage]=useState('');
 const [busy,setBusy]=useState(false);
 const [linkMessage,setLinkMessage]=useState('');
 const openFolder=()=>{
  const url=folderProtocolUrl(path);
  if(!url){setLinkMessage('Informe um caminho Windows válido (ex.: Z:\\Pasta ou \\\\servidor\\pasta).');return;}
  setLinkMessage('A abertura depende do aplicativo auxiliar FLOWTASK instalado e autorizado no Windows. Se não abrir, use Copiar caminho.');
  window.location.href=url;
 };
 const copyFolder=async()=>{
  const valid=normalizeWindowsFolderPath(path);
  if(!valid){setLinkMessage('Informe um caminho Windows válido antes de copiar.');return;}
  try{await navigator.clipboard.writeText(valid);setLinkMessage('Caminho copiado. Cole no Explorador de Arquivos do Windows.');}
  catch{setLinkMessage('Não foi possível copiar automaticamente. Selecione e copie o caminho no campo acima.');}
 };
 useEffect(()=>{setPath(savedPath());setMessage('');},[task.id,task.customFields?.[PATH_KEY],task.comments]);
 const save=()=>{
  if(!canEditProcess(profile)||busy)return;
  const value=path.trim();
  setBusy(true);setMessage('');
  const previous=savedPath();
  if(value===previous){setMessage('O caminho já está salvo. Nenhuma alteração foi necessária.');setBusy(false);return;}
  const stamp=new Date().toISOString();
  const existingPathComment=task.comments?.find(comment=>comment.content.startsWith(COMMENT_PREFIX));
  const pathComment={
   id:existingPathComment?.id||'comm-folder-path-'+Date.now(),
   authorName:profile?.name||'Usuário',authorId:profile?.id,authorRole:profile?.role||'Usuário',
   content:COMMENT_PREFIX+value,createdAt:stamp,isResolved:false
  };
  const updated:ProcessTask=synchronizeFolderPathPending({
   ...task,
   comments:existingPathComment
    ?task.comments.map(comment=>comment.id===existingPathComment.id?pathComment:comment)
    :[pathComment,...(task.comments||[])],
   customFields:{...(task.customFields||{}),[PATH_KEY]:value},
   customFieldLabels:{...(task.customFieldLabels||{}),[PATH_KEY]:'Caminho do processo'},
   auditLogs:[{
    id:'aud-folder-path-'+Date.now(),taskId:task.id,processNumber:task.processNumber,
    timestamp:stamp,user:profile?.name||'Usuário',action:'Caminho do processo atualizado',
    previousValue:previous,newValue:value||'Não cadastrado'
   },...(task.auditLogs||[])]
  },stamp);
  try{
   const result=onUpdateTask(updated);
   if(result===false){setMessage('Não foi possível salvar. Verifique suas permissões.');return;}
   setMessage('Caminho salvo no processo.');
  }catch(error){setMessage(error instanceof Error?error.message:'Falha ao salvar o caminho.');}
  finally{setBusy(false);}
 };
 return <section aria-label="Caminho da pasta do processo" className="rounded-lg border border-cyan-200 bg-cyan-50/60 p-3">
  <label className="block text-xs font-bold text-slate-800" htmlFor="process-folder-path">Caminho da pasta / diretório do processo {!requiresProcessFolderPath(task)&&'(opcional — arquivo físico)'}</label>
  <div className="mt-1 flex flex-wrap gap-2">
   <input id="process-folder-path" type="text" maxLength={1000} value={path} disabled={!canEditProcess(profile)||busy} onChange={e=>setPath(e.target.value)} onKeyDown={e=>{if(e.key==='Enter'){e.preventDefault();save();}}} placeholder="Ex.: \\\\servidor\\Processos\\2026\\Distratos\\..." className="min-w-0 flex-1 rounded-md border border-slate-300 bg-white px-3 py-2 text-sm disabled:bg-slate-100"/>
   <button type="button" disabled={!canEditProcess(profile)||busy} onClick={save} className="rounded-md bg-cyan-700 px-4 py-2 text-xs font-bold text-white disabled:opacity-50">{busy?'Salvando...':'Salvar caminho'}</button>
  </div>
  {path.trim()&&<div className="mt-2 flex flex-wrap gap-2">
   <button type="button" onClick={openFolder} className="rounded-md border border-cyan-700 px-3 py-2 text-xs font-bold text-cyan-900">Abrir pasta no Windows</button>
   <button type="button" onClick={copyFolder} className="rounded-md border border-slate-300 px-3 py-2 text-xs font-semibold text-slate-800">Copiar caminho</button>
  </div>}
  {linkMessage&&<p role="status" className="mt-1 text-xs text-slate-700">{linkMessage}</p>}
  <p className="mt-1 text-[11px] text-slate-600">O caminho ficará vinculado a este processo e será exibido no resumo de aprovação.</p>
  {message&&<p role="status" className="mt-1 text-xs font-semibold text-cyan-900">{message}</p>}
 </section>;
}
