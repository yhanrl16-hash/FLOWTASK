import React,{useState} from 'react';
import {CalendarDays,X} from 'lucide-react';
import type {ProcessTask} from '../types';
import type {PersonalCalendarEvent,buildProcessCalendarEvents} from './CalendarView';
import type {GoogleCalendarEntry} from './GoogleCalendarConnection';

type ProcessEvent=ReturnType<typeof buildProcessCalendarEvents>[number];
export type TodayEvent={id:string;title:string;time:string;detail?:string;processId?:string;source:'Processo'|'Manual'|'Google Calendar'};
export function buildTodayEvents(day:string,processes:ProcessEvent[],manual:PersonalCalendarEvent[],google:GoogleCalendarEntry[]):TodayEvent[]{
 const local=manual.filter(e=>e.date===day);
 const entries:TodayEvent[]=[
  ...processes.filter(e=>e.date===day).map(e=>({id:'process-'+e.id,title:e.label,time:'',detail:e.task.processNumber+' · '+e.task.clientName,processId:e.task.id,source:'Processo' as const})),
  ...local.map(e=>({id:'manual-'+e.id,title:e.title,time:e.time,detail:e.description,processId:e.processId,source:'Manual' as const})),
  ...google.filter(e=>e.date===day&&!local.some(m=>m.id===e.manualId)).map(e=>({id:'google-'+e.id,title:e.title,time:e.time,detail:e.description,source:'Google Calendar' as const})),
 ];
 return [...new Map(entries.map(e=>[e.id,e])).values()].sort((a,b)=>a.time.localeCompare(b.time)||a.title.localeCompare(b.title,'pt-BR'));
}
export function TodayEventsNote({day,userId,events,tasks,onOpenTask}:{day:string;userId:string;events:TodayEvent[];tasks:ProcessTask[];onOpenTask:(task:ProcessTask)=>void}){
 const key='flowtask_today_events_dismissed_v1:'+userId;
 const [dismissed,setDismissed]=useState(()=>{try{return sessionStorage.getItem(key)||'';}catch{return '';}});
 if(!events.length||dismissed===day)return null;
 const close=()=>{setDismissed(day);try{sessionStorage.setItem(key,day);}catch{/* Sessão atual em memória. */}};
 return <aside aria-label="Eventos de hoje" className="mb-4 max-w-full rounded-xl border border-amber-300 bg-amber-50 p-4 text-slate-900 shadow-sm">
  <div className="flex items-start justify-between gap-3">
   <div><h2 className="flex items-center gap-2 font-bold text-amber-950"><CalendarDays aria-hidden="true" className="h-5 w-5"/> Eventos de hoje</h2><p className="text-xs text-slate-700">{day.split('-').reverse().join('/')} · {events.length} evento(s)</p></div>
   <button type="button" aria-label="Fechar nota de eventos de hoje" onClick={close} className="rounded-lg border border-amber-300 p-2 text-amber-950 hover:bg-amber-100"><X aria-hidden="true" className="h-4 w-4"/></button>
  </div>
  <ul className="mt-3 max-h-56 space-y-2 overflow-y-auto">
   {events.map(e=>{const task=tasks.find(t=>t.id===e.processId);return <li key={e.id} className="rounded-lg border border-amber-200 bg-white/80 p-2 text-sm"><p className="break-words font-semibold text-slate-900">{e.time?e.time+' · ':''}{e.title}</p><p className="text-xs text-slate-600">{e.source}</p>{e.detail&&<p className="whitespace-pre-wrap break-words text-xs text-slate-700">{e.detail}</p>}{task&&<button type="button" className="text-xs font-semibold text-blue-700 underline" onClick={()=>onOpenTask(task)}>Abrir processo</button>}</li>;})}
  </ul>
 </aside>;
}
