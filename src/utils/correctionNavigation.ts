import type {ProcessTask,Stage} from '../types';
import {isTaskCanceled,isTaskCompletedOrFinal} from './sla';
import {hasActualArchiveRecord} from './myPendingTasks';
export type CorrectionTab='waiting'|'working'|'recheck'|'history';
const norm=(v:string)=>v.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().trim();
export function correctionStage(name:string):Exclude<CorrectionTab,'history'>|null{
 const n=norm(name);
 if(/reconfer|reconferencia|nova (conferencia|revisao)/.test(n))return 'recheck';
 if(!/correcao|corrig|reprovad|devolvid/.test(n))return null;
 return /em correcao|corrigindo|correcao em andamento/.test(n)?'working':'waiting';
}
export function currentCorrection(task:ProcessTask,stages:readonly Stage[]){
 if(task.isArchived||hasActualArchiveRecord(task)||isTaskCanceled(task.currentStageId,[...stages])||isTaskCompletedOrFinal(task.currentStageId,[...stages]))return null;
 const stage=stages.find(s=>s.id===task.currentStageId);return stage?correctionStage(stage.name):null;
}
export function correctionHistory(task:ProcessTask){return (task.history||[]).filter(h=>correctionStage(h.newStageName||'')||correctionStage(h.previousStageName||''));}
export function correctionProcesses(tasks:readonly ProcessTask[],stages:readonly Stage[],tab?:CorrectionTab){return tasks.filter(t=>tab==='history'?correctionHistory(t).length>0:tab?currentCorrection(t,stages)===tab:currentCorrection(t,stages)!==null);}
