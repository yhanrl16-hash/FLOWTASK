import type {ProcessTask,Stage} from '../types';
import {resolveProcessPriority} from './processPriority';
import {calculateProcessSLA} from './sla';
export const PROCESS_ORDER_OPTIONS = [
 ['original','Ordem atual'],['newest','Mais recentes primeiro'],['oldest','Mais antigos primeiro'],
 ['name_asc','Nome: A → Z'],['name_desc','Nome: Z → A'],
 ['number_asc','Número: crescente'],['number_desc','Número: decrescente'],
 ['priority','Maior prioridade primeiro'],
] as const;
export const OVERDUE_ORDER_OPTIONS = [
 ['delay_desc','Maior tempo de atraso primeiro'],
 ['delay_asc','Menor tempo de atraso primeiro'],
] as const;
export type ProcessOrder = (typeof PROCESS_ORDER_OPTIONS | typeof OVERDUE_ORDER_OPTIONS)[number][0];
const collator = new Intl.Collator('pt-BR',{numeric:true,sensitivity:'base'});
/** Returns a copy; sorting never changes shared records or the source array. */
export function orderProcesses(tasks:ProcessTask[],order:ProcessOrder,stages:Stage[]=[],now:Date=new Date()):ProcessTask[]{
 const result=[...tasks];
 if(order==='original')return result;
 if(order==='delay_desc'||order==='delay_asc'){
  const direction=order==='delay_desc'?-1:1;
  return result
   .map(task=>({task,delayMs:calculateProcessSLA(task,stages,now).delayMs}))
   .sort((a,b)=>direction*(a.delayMs-b.delayMs))
   .map(({task})=>task);
 }
 const priority:Record<string,number>={urgente:0,alta:1,normal:2,baixa:3};
 const date=(value:string)=>{const n=Date.parse(value);return Number.isFinite(n)?n:null;};
 return result.sort((a,b)=>{
  if(order==='newest'||order==='oldest'){
   const x=date(a.openedAt),y=date(b.openedAt);
   if(x===null||y===null)return x===y?0:x===null?1:-1;
   return order==='newest'?y-x:x-y;
  }
  if(order==='priority'){
    const aLevel=a.category&&a.currentStageId?resolveProcessPriority(a,stages,now).level:a.priority;
    const bLevel=b.category&&b.currentStageId?resolveProcessPriority(b,stages,now).level:b.priority;
    return (priority[aLevel]??4)-(priority[bLevel]??4);
   }
  const number=order.startsWith('number');
  const x=(number?a.processNumber:a.taskName)||'',y=(number?b.processNumber:b.taskName)||'';
  if(!x||!y)return x===y?0:!x?1:-1;
  return collator.compare(x,y)*(order.endsWith('desc')?-1:1);
 });
}
