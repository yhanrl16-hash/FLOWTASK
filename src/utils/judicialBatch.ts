import {pendingJudicial} from './judicialAlerts';
import type {ProcessTask,Stage} from '../types';

type Route={to:string[];cc:string[];bcc:string[]};
type Routes=Record<number,Route>;
export function candidates(name:string,task:ProcessTask,stages:Stage[]|undefined,now:Date,routes:Routes){
  return pendingJudicial(task,stages,now).filter(r=>r.days>=0&&r.days<=10).map(row=>{
    const day=routes[row.days]?row.days:10;
    const route=routes[day];
    const group=JSON.stringify([route.to,route.cc,route.bcc].map(list=>[...list].sort()));
    const key=[name,row.id,row.date];
    // A primeira oportunidade usa a reserva de 10 dias mesmo se o cadastro for tardio.
    return {name,task,row,day,route,group,key:[...key,day],initial:[...key,10]};
  });
}
export function groupCandidates<T extends {group:string;row:{date:string};name:string}>(items:T[]){
  const groups=new Map<string,T[]>();
  for(const item of [...items].sort((a,b)=>a.row.date.localeCompare(b.row.date)||a.name.localeCompare(b.name))){
    if(!groups.has(item.group)) groups.set(item.group,[]);
    groups.get(item.group)!.push(item);
  }
  return Array.from(groups.values());
}
