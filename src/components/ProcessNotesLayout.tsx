import React from 'react';
import type {ProcessTask,Stage} from '../types';
import {buildProcessStageNote,NOTE_DISTRATO_OPTIONS,type NoteDistratoFilter} from '../utils/processStageNotes';
import {buildNoteFromTemplate,notesForLocation,type NoteLocation} from '../utils/systemNoteTemplates';
import {useSystemNoteTemplates} from '../services/systemNoteSettings';
import {SystemApprovalNoteCard} from './NotesView';

export type StageNoteKind='ready'|'forwarded'|'correction';
const LOCATION:Record<StageNoteKind,NoteLocation>={ready:'approvals-pending',forwarded:'approvals-sent',correction:'correction'};
const HINT:Partial<Record<NoteLocation,string>>={'approvals-pending':'Processos pendentes de envio','approvals-sent':'Processos encaminhados','correction':'Etapas ativas de correção'};

/** Notas automáticas de um local: projeção de dados confirmados, nunca um registro gravável. */
export function SystemNotesAt({location,tasks,stages,ready,viewerRole}:{location:NoteLocation;tasks:readonly ProcessTask[];stages:readonly Stage[];ready:boolean;viewerRole?:string}){
 const [filter,setFilter]=React.useState<NoteDistratoFilter>('all');
 const {templates}=useSystemNoteTemplates();
 const visible=notesForLocation(templates,location,viewerRole);
 const notes=React.useMemo(()=>{
  if(!ready)return null;
  const scoped=filter==='all'?tasks:tasks.filter(task=>task.category===filter);
  return visible.map(template=>template.builtIn==='correction'&&!template.customized?buildProcessStageNote('correction',tasks,stages,filter):buildNoteFromTemplate(template,scoped,stages));
 },[ready,filter,tasks,stages,templates,location,viewerRole]);
 if(!visible.length)return null;
 if(!notes)return <p role="status" className="rounded-lg border border-amber-400/50 p-3 text-xs">Aguardando a confirmação dos processos e etapas para gerar a nota.</p>;
 return <div className="min-w-0 space-y-2" data-process-note-kind={location==='approvals-pending'?'ready':location==='approvals-sent'?'forwarded':location}>
  <label className="flex flex-wrap items-center gap-2 text-xs font-semibold">
   Tipo de distrato da nota
   <select aria-label="Tipo de distrato da nota" className="min-w-0 max-w-full flex-1 rounded-md border border-current/30 bg-slate-900 px-2 py-1.5 text-white" value={filter} onChange={event=>setFilter(event.target.value as NoteDistratoFilter)}>
    {NOTE_DISTRATO_OPTIONS.map(option=><option key={option} value={option}>{option==='all'?'Todos os tipos':option}</option>)}
   </select>
  </label>
  {HINT[location]&&<p className="text-xs opacity-80">{HINT[location]} · filtro exclusivo da nota</p>}
  {notes.map(note=><React.Fragment key={note.id}><SystemApprovalNoteCard note={note}/></React.Fragment>)}
 </div>;
}

export function ProcessStageNote({kind,...props}:{kind:StageNoteKind;tasks:readonly ProcessTask[];stages:readonly Stage[];ready:boolean;viewerRole?:string}){
 return <SystemNotesAt location={LOCATION[kind]} {...props}/>;
}
