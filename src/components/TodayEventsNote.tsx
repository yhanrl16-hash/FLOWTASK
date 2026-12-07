import React,{useState} from 'react';
import {CalendarDays,X,ChevronDown,ChevronUp} from 'lucide-react';
import {createPortal} from 'react-dom';
import type {ProcessTask,Stage} from '../types';
import {processCalendarDescription,combineCalendarDescription} from '../utils/processCalendarDescription';
import type {PersonalCalendarEvent,buildProcessCalendarEvents} from './CalendarView';
import type {GoogleCalendarEntry} from './GoogleCalendarConnection';

type ProcessEvent=ReturnType<typeof buildProcessCalendarEvents>[number];
export type TodayEvent={id:string;title:string;time:string;detail?:string;processId?:string;source:'Processo'|'Manual'|'Google Calendar'|'Feriado'};
export function unlinkedGoogleEvents(manual:PersonalCalendarEvent[],google:GoogleCalendarEntry[],processes:Pick<ProcessEvent,'id'>[]=[]):GoogleCalendarEntry[]{
 const ids=new Set(manual.map(e=>e.id));
 const processIds=new Set(processes.map(e=>e.id));
 return google.filter(e=>(!e.manualId||!ids.has(e.manualId))&&(!e.processEventId||!processIds.has(e.processEventId)));
}
export function buildTodayEvents(day:string,processes:ProcessEvent[],manual:PersonalCalendarEvent[],google:GoogleCalendarEntry[],stages:Stage[]=[],manualProcessDetails:Record<string,string>={}):TodayEvent[]{
 const local=manual.filter(e=>e.date===day);
 const entries:TodayEvent[]=[
  ...processes.filter(e=>e.date===day).map(e=>({id:'process-'+e.id,title:e.label,time:'',detail:processCalendarDescription(e.task,stages,e),processId:e.task.id,source:'Processo' as const})),
  ...local.map(e=>({id:'manual-'+e.id,title:e.title,time:e.time,detail:combineCalendarDescription(e.description,manualProcessDetails[e.id]),processId:e.processId,source:'Manual' as const})),
  ...unlinkedGoogleEvents(manual,google,processes).filter(e=>e.date===day).map(e=>({id:'google-'+e.id,title:e.title,time:e.time,detail:e.description,source:e.holiday?'Feriado' as const:'Google Calendar' as const})),
 ];
 return [...new Map(entries.map(e=>[e.id,e])).values()].sort((a,b)=>a.time.localeCompare(b.time)||a.title.localeCompare(b.title,'pt-BR'));
}
export function TodayEventsNote({day,userId,events,tasks,onOpenTask}:{day:string;userId:string;events:TodayEvent[];tasks:ProcessTask[];onOpenTask:(task:ProcessTask)=>void}){
 const key='flowtask_today_events_dismissed_v1:'+userId;
 const [dismissed,setDismissed]=useState(()=>{try{return sessionStorage.getItem(key)||'';}catch{return '';}});
 const [expanded,setExpanded]=useState(true);
 if(!events.length||dismissed===day)return null;
 const close=()=>{setDismissed(day);try{sessionStorage.setItem(key,day);}catch{/* Sessão atual em memória. */}};
 const note=<aside aria-label="Eventos de hoje" className="fixed right-4 top-20 z-[80] w-[min(23rem,calc(100vw-2rem))] rounded-xl border border-amber-400/70 bg-slate-950 p-3 text-slate-100 shadow-2xl" style={{backgroundColor:'#111827',color:'#f1f5f9'}}>
  <div className="flex items-start justify-between gap-3">
   <div><h2 className="flex items-center gap-2 font-bold text-amber-200"><CalendarDays aria-hidden="true" className="h-5 w-5"/> Eventos de hoje</h2><p className="text-xs text-slate-200">{day.split('-').reverse().join('/')} · {events.length} evento(s)</p></div>
   <div className="flex gap-1"><button type="button" aria-label={expanded?'Recolher eventos':'Expandir eventos'} aria-expanded={expanded} onClick={()=>setExpanded(v=>!v)} className="rounded-lg border border-slate-600 p-2 text-slate-100">{expanded?<ChevronUp className="h-4 w-4"/>:<ChevronDown className="h-4 w-4"/>}</button><button type="button" aria-label="Fechar nota de eventos de hoje" onClick={close} className="rounded-lg border border-amber-300 p-2 text-amber-200 hover:bg-slate-800"><X aria-hidden="true" className="h-4 w-4"/></button></div>
  </div>
  {expanded&&<ul className="mt-3 max-h-56 space-y-2 overflow-y-auto">
   {events.map(e=>{const task=tasks.find(t=>t.id===e.processId);return <li key={e.id} className="rounded-lg border border-slate-600 bg-slate-800 p-2 text-sm" style={{backgroundColor:'#1e293b',color:'#f1f5f9'}}><p className="break-words font-semibold text-slate-100">{e.time?e.time+' · ':''}{e.title}</p><p className="text-xs text-slate-300">{e.source}</p>{e.detail&&<p className="whitespace-pre-wrap break-words text-xs text-slate-200">{e.detail}</p>}{task&&<button type="button" className="text-xs font-semibold text-cyan-300 underline" onClick={()=>onOpenTask(task)}>Abrir processo</button>}</li>;})}
  </ul>}
 </aside>;
 return typeof document==='undefined'?note:createPortal(note,document.body);
}
