import {useSyncExternalStore} from 'react';
import {calculateProcessSLA} from '../utils/sla';
import type {ProcessTask,Stage} from '../types';

// A single ticker for visible counters, independent of the application tree.
const listeners=new Set<()=>void>();
let tick=0;
let timer:number|undefined;
function refresh(){
  clearTimeout(timer);
  if(document.hidden||!listeners.size)return;
  tick=Date.now();
  for(const notify of listeners)notify();
  timer=window.setTimeout(refresh,1000-tick%1000);
}
function subscribe(notify:()=>void){
  listeners.add(notify);
  if(listeners.size===1){
    document.addEventListener('visibilitychange',refresh);
    refresh();
  }
  return ()=>{
    listeners.delete(notify);
    if(!listeners.size){
      clearTimeout(timer);
      tick=0;
      document.removeEventListener('visibilitychange',refresh);
    }
  };
}
const current=()=>tick;
const initial=()=>0;
export function LiveSla({task,stages,children,overdue=false}:{
 task:ProcessTask;stages:Stage[];children:string;overdue?:boolean
}){
  const time=useSyncExternalStore(subscribe,current,initial);
  if(!time)return <>{children}</>;
  const sla=calculateProcessSLA(task,stages,new Date(time));
  return <>{overdue&&sla.isOverdue?'PRAZO VENCIDO ('+sla.formattedDelay+')':sla.formattedRemaining}</>;
}
