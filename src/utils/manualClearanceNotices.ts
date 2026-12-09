import type {NotificationItem,ProcessTask,Stage} from '../types';
import {manualClearanceAlertDays,manualClearanceAlertText,manualProvisionedStatus} from './paymentEntries';
import {isTaskCanceled} from './sla';
import {formatBRL} from './processCalculations';
const prefix='manual-clearance:';
export function manualClearanceNotices(tasks:readonly ProcessTask[],stages:Stage[],now:Date):NotificationItem[]{
 const result:NotificationItem[]=[];const seen=new Set<string>();
 for(const task of tasks){
  if(isTaskCanceled(task.currentStageId,stages)||/^(?:processo )?cancelad[oa]s?$/i.test(stages.find(s=>s.id===task.currentStageId)?.name.trim()||''))continue;
  // Arquivo não encerra uma obrigação financeira ainda programada.
  for(const entry of task.paymentEntries||[]){
   const days=manualClearanceAlertDays(entry,now,task.category);if(days===undefined)continue;
   const id=prefix+task.id+':'+entry.id;if(seen.has(id))continue;seen.add(id);
   result.push({id,taskId:task.id,processNumber:task.processNumber,type:'assignment',title:days<=0?(manualProvisionedStatus(entry,now,task.category)?.label||'Conferir baixa ou prorrogar despesa'):'Conferir baixa ou prorrogar despesa',message:[task.clientName,entry.purpose+' — parcela '+entry.parcel,formatBRL(entry.amountCents/100),'Data prevista: '+entry.plannedDate.split('-').reverse().join('/'),entry.processNumber?'Proc. '+entry.processNumber:'',manualClearanceAlertText(days)].filter(Boolean).join(' · '),createdAt:now.toISOString(),read:false,severity:days<0?'error':'warning',pinned:true});
  }
 }
 return result;
}
export function reconcileManualClearanceNotices(previous:NotificationItem[],active:NotificationItem[]):NotificationItem[]{
 const old=new Map(previous.map(n=>[n.id,n]));
 const next=[...active.map(n=>{const p=old.get(n.id);return p&&p.title===n.title&&p.message===n.message&&p.severity===n.severity?p:n;}),...previous.filter(n=>!n.id.startsWith(prefix))];
 return next.length===previous.length&&next.every((n,i)=>n===previous[i])?previous:next;
}
