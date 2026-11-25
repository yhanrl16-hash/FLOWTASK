import React from 'react';
import {Clock3} from 'lucide-react';
import type {Stage} from '../types';
import {
 addConferenceWorkTime,conferenceModeForTab,conferenceWorkStorageKey,
 formatConferenceWorkTime,isConferenceClockRunning,isConferenceStage,
 parseConferenceWorkTotals,type ConferenceWorkMode,
} from '../utils/conferenceWorkClock';

type Props={
 processId:string;
 stageId:string;
 stageStartedAt?:string;
 stage?:Pick<Stage,'name'>;
 userId:string;
 activeTab:string;
 /** Modais de edição, transferência e mudança de etapa suspendem a medição. */
 coveredByModal?:boolean;
 /** Visualização sem permissão de edição não é tempo de trabalho. */
 workAllowed?:boolean;
 onWorkStarted?:(startedAt:string)=>Promise<void>;
};

/** Cronômetro local do usuário: mede apenas tempo com a guia do processo
 * visível e focada. Os totais ficam neste navegador. O início real da contagem
 * também pode ser comunicado ao processo para compor seu histórico de comentários.
 */
export function ConferenceWorkClock({
 processId,stageId,stageStartedAt,stage,userId,activeTab,coveredByModal=false,workAllowed=true,onWorkStarted,
}:Props){
 const storageKey=conferenceWorkStorageKey(userId,processId,stageId,stageStartedAt);
 const totalsRef=React.useRef((()=>{
  if(typeof window==='undefined')return parseConferenceWorkTotals(null);
  try{return parseConferenceWorkTotals(window.localStorage.getItem(storageKey));}
  catch{return parseConferenceWorkTotals(null);}
 })());
 const startedRef=React.useRef<{mode:ConferenceWorkMode;startedAt:number}|null>(null);
 const workStartedAt=React.useRef<string|null>(null);
 const startCallback=React.useRef(onWorkStarted);
 startCallback.current=onWorkStarted;
 const startSave=React.useRef<'idle'|'saving'|'saved'>('idle');
 const [startSaveError,setStartSaveError]=React.useState(false);
 const saveStart=React.useCallback(()=>{
  const startedAt=workStartedAt.current,save=startCallback.current;
  if(!startedAt||!save||startSave.current!=='idle')return;
  startSave.current='saving';
  setStartSaveError(false);
  void save(startedAt).then(()=>{startSave.current='saved';},()=>{
   startSave.current='idle';
   setStartSaveError(true);
  });
 },[]);
 const [tick,setTick]=React.useState(0);
 const [windowAvailable,setWindowAvailable]=React.useState(false);
 const [storageAvailable,setStorageAvailable]=React.useState(true);

 const readActivity=React.useCallback(()=>{
  setWindowAvailable(document.visibilityState==='visible'&&document.hasFocus());
 },[]);
 React.useEffect(()=>{
  readActivity();
  window.addEventListener('focus',readActivity);
  window.addEventListener('blur',readActivity);
  document.addEventListener('visibilitychange',readActivity);
  return ()=>{
   window.removeEventListener('focus',readActivity);
   window.removeEventListener('blur',readActivity);
   document.removeEventListener('visibilitychange',readActivity);
  };
 },[readActivity]);

 const selectedMode=conferenceModeForTab(activeTab);
 const running=isConferenceClockRunning(
  stage,activeTab,windowAvailable,windowAvailable,coveredByModal||!workAllowed);
 const activeMode=running?selectedMode:null;

 React.useEffect(()=>{
  if(!activeMode)return;
  const startedAt=Date.now();
  startedRef.current={mode:activeMode,startedAt};
  workStartedAt.current??=new Date(startedAt).toISOString();
  saveStart();
  const commit=()=>{
   const active=startedRef.current;
   if(!active||active.mode!==activeMode)return;
   const instant=Date.now();
   totalsRef.current=addConferenceWorkTime(totalsRef.current,active.mode,instant-active.startedAt);
   startedRef.current={mode:activeMode,startedAt:instant};
   try{window.localStorage.setItem(storageKey,JSON.stringify(totalsRef.current));}
   catch{setStorageAvailable(false);}
  };
  let seconds=0;
  const interval=window.setInterval(()=>{
   seconds+=1;
   if(seconds%5===0)commit();
   setTick(value=>value+1);
  },1000);
  window.addEventListener('pagehide',commit);
  return ()=>{
   window.clearInterval(interval);
   window.removeEventListener('pagehide',commit);
   commit();
   startedRef.current=null;
  };
 },[activeMode,storageKey,saveStart]);
 // Se o registro mudar em outra aba do mesmo navegador, reter os maiores
 // totais já confirmados em vez de restaurar um snapshot local antigo.
 React.useEffect(()=>{
  const onStorage=(event:StorageEvent)=>{
   if(event.key!==storageKey)return;
   const incoming=parseConferenceWorkTotals(event.newValue);
   totalsRef.current={
    editingMs:Math.max(totalsRef.current.editingMs,incoming.editingMs),
    reviewingMs:Math.max(totalsRef.current.reviewingMs,incoming.reviewingMs),
   };
   setTick(value=>value+1);
  };
  window.addEventListener('storage',onStorage);
  return ()=>window.removeEventListener('storage',onStorage);
 },[storageKey]);
 if(!isConferenceStage(stage)||!selectedMode||!workAllowed)return null;
 const active=startedRef.current;
 const liveElapsed=active&&activeMode===active.mode?Math.max(0,Date.now()-active.startedAt):0;
 const editingMs=totalsRef.current.editingMs+(activeMode==='editing'?liveElapsed:0);
 const reviewingMs=totalsRef.current.reviewingMs+(activeMode==='reviewing'?liveElapsed:0);
 return <section aria-label="Cronômetro de conferência do processo" className="mx-4 mt-2 rounded-lg border border-indigo-200 bg-indigo-50 px-3 py-2 text-xs text-indigo-950 sm:mx-6" data-conference-clock-tick={tick}>
  <div className="flex flex-wrap items-center justify-between gap-2">
   <div className="flex items-center gap-2 font-bold"><Clock3 className="h-4 w-4"/>
    Cronômetro de conferência
    <span className={running?'rounded bg-emerald-100 px-2 py-0.5 text-emerald-800':'rounded bg-amber-100 px-2 py-0.5 text-amber-900'}>
     {running?'Contando':'Pausado'}
    </span>
   </div>
   <strong className="font-mono text-sm tabular-nums" aria-live="off">{formatConferenceWorkTime(editingMs+reviewingMs)}</strong>
  </div>
  <div className="mt-1 flex flex-wrap gap-x-4 gap-y-1 text-[11px]">
   <span className={selectedMode==='editing'?'font-bold':''}>Editando: {formatConferenceWorkTime(editingMs)}</span>
   <span className={selectedMode==='reviewing'?'font-bold':''}>Revisando: {formatConferenceWorkTime(reviewingMs)}</span>
  </div>
  {startSaveError&&<p role="alert" className="mt-1 text-xs">
   Falha ao registrar o início da análise.{' '}
   <button type="button" className="font-bold underline" onClick={saveStart}>Tentar novamente</button>
  </p>}
  <p className="mt-1 text-[10px] text-indigo-700">Conta somente com esta guia e janela ativas; pausa ao sair. Registro local por usuário, independente do SLA.{!storageAvailable?' O navegador bloqueou a gravação local deste tempo.':''}</p>
 </section>;
}
