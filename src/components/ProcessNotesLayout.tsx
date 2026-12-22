import React from 'react';
import type {ProcessTask,Stage} from '../types';
import {buildProcessStageNote,NOTE_DISTRATO_OPTIONS,type NoteDistratoFilter,type ProcessStageSystemNote} from '../utils/processStageNotes';
import {SystemApprovalNoteCard} from './NotesView';

/** The note is a projection of confirmed data, never a new writable record. */
export function ProcessStageNote({kind,tasks,stages,ready}:{kind:Exclude<ProcessStageSystemNote['kind'],'pendings'>;tasks:readonly ProcessTask[];stages:readonly Stage[];ready:boolean}){
 const [filter,setFilter]=React.useState<NoteDistratoFilter>('all');
 const note=React.useMemo(()=>{if(!ready)return null;return buildProcessStageNote(kind,tasks,stages,filter);},[kind,tasks,stages,ready,filter]);
 if(!note)return <p role="status" className="rounded-lg border border-amber-400/50 p-3 text-xs">Aguardando a confirmação dos processos e etapas para gerar a nota.</p>;
 return <div className="min-w-0 space-y-2" data-process-note-kind={kind}>
  <label className="flex flex-wrap items-center gap-2 text-xs font-semibold">
   Tipo de distrato da nota
   <select aria-label="Tipo de distrato da nota" className="min-w-0 max-w-full flex-1 rounded-md border border-current/30 bg-slate-900 px-2 py-1.5 text-white" value={filter} onChange={event=>setFilter(event.target.value as NoteDistratoFilter)}>
    {NOTE_DISTRATO_OPTIONS.map(option=><option key={option} value={option}>{option==='all'?'Todos os tipos':option}</option>)}
   </select>
  </label>
  <p className="text-xs opacity-80">{kind==='conference'?'Processos da fila de conferência':kind==='correction'?'Etapas ativas de correção':'Processos pendentes de envio'} · filtro exclusivo da nota</p>
  <SystemApprovalNoteCard note={note}/>
 </div>;
}
