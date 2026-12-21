import React from 'react';
import type {ProcessTask,Stage} from '../types';
import {buildSystemApprovalNotes} from '../utils/systemApprovalNotes';
import {buildSystemCorrectionNote} from '../utils/systemCorrectionNote';
import {buildSystemPendingNote} from '../utils/systemPendingNote';
import {SystemApprovalNoteCard,type SystemNote} from './NotesView';

/** The note is a projection of confirmed data, never a new writable record. */
export function ProcessStageNote({kind,tasks,stages,ready}:{kind:SystemNote['kind'];tasks:readonly ProcessTask[];stages:readonly Stage[];ready:boolean}){
 const note=React.useMemo(()=>{
  if(!ready)return null;
  if(kind==='correction')return buildSystemCorrectionNote(tasks,stages);
  if(kind==='pendings')return buildSystemPendingNote(tasks,stages);
  return buildSystemApprovalNotes(tasks,stages).find(item=>item.kind===kind)||null;
 },[kind,tasks,stages,ready]);
 if(!note)return <p role="status" className="rounded-lg border border-amber-400/50 p-3 text-xs">Aguardando a confirmação dos processos e etapas para gerar a nota.</p>;
 return <div className="min-w-0 space-y-1" data-process-note-kind={kind}>
  <p className="text-xs opacity-80">{kind==='correction'?'Todas as etapas ativas de correção':kind==='pendings'?'Pendências de toda a base de processos':kind==='ready'?'Todos os processos pendentes de envio':'Processos em conferência'} · independente dos filtros da lista</p>
  <SystemApprovalNoteCard note={note}/>
 </div>;
}

