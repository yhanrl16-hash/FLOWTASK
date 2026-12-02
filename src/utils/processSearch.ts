import type {ProcessTask} from '../types';
import {taskNameWithSale} from './processIdentity';
export const normalizeProcessSearch=(value:unknown)=>String(value??'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLocaleLowerCase('pt-BR').trim().replace(/\s+/g,' ');
const digits=(value:unknown)=>String(value??'').replace(/\D/g,'');
/** No assumption that historical or imported fields are strings. */
export function processSearchScore(task:ProcessTask,query:string):number{
 const q=normalizeProcessSearch(query);if(!q)return 0;
 const ids=[task.id,task.clientId,task.processNumber,task.standardProcessNumber,task.customFields?.Venda];
 const raw=String(task.taskName??'');
 const fields=[...ids,raw,typeof task.taskName==='string'?taskNameWithSale(task):'',task.clientName,task.clientDoc,task.quadra,task.lote,task.enterprise,task.loteamento,task.companySpe,task.category,task.currentAssignee,...(Array.isArray(task.documents)?task.documents.map(d=>d?.name):[])].map(normalizeProcessSearch).filter(Boolean);
 if(ids.some(v=>normalizeProcessSearch(v)===q))return 100;
 if(fields.some(v=>v===q))return 90;
 if(/^[\d.\-/\s]+$/.test(q)&&digits(q).length>=3&&[task.clientDoc,task.clientId,task.processNumber,task.customFields?.Venda].some(v=>digits(v).includes(digits(q))))return 80;
 if(fields.some(v=>v.includes(q)))return 60;
 const tokens=q.split(/[^\p{L}\p{N}]+/u).filter(Boolean);
 const joined=fields.join(' ');
 return tokens.length&&tokens.every(t=>joined.includes(t))?40:0;
}
export function searchProcesses(tasks:readonly ProcessTask[],query:string):ProcessTask[]{
 return tasks.map(task=>({task,score:processSearchScore(task,query)})).filter(r=>r.score>0).sort((a,b)=>b.score-a.score).map(r=>r.task);
}
