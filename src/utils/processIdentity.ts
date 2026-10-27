import type {ProcessTask} from '../types';
import {findCompanyWork} from '../services/companyWorks';
import {repairTextEncoding} from './textEncoding';
const text=(value:unknown)=>repairTextEncoding(String(value||'')).trim().replace(/\s+/g,' ').toUpperCase();
export function standardTaskName(task:Pick<ProcessTask,'clientId'|'clientName'|'quadra'|'lote'|'companySpe'|'enterprise'>):string{
 const company=text(task.companySpe||findCompanyWork(task.enterprise||'','workCode')?.company||task.enterprise).replace(/\s+LTDA\.?$/,'');
 return [task.clientId&&`ID: ${text(task.clientId)}`,text(task.clientName),[task.quadra&&`QD ${text(task.quadra)}`,task.lote&&`LT ${text(task.lote)}`].filter(Boolean).join(' '),company].filter(Boolean).join(' - ');
}
export const officialProcessNumber=(value:string)=>{const match=value.trim().toUpperCase().match(/^PROC-\d{4}-(\d{4,})$/);return !!match&&Number.isSafeInteger(Number(match[1]))&&Number(match[1])>0;};
export function sequenceMaximum(tasks:Pick<ProcessTask,'processNumber'>[],year:number):number{
 return tasks.reduce((max,task)=>{const match=task.processNumber?.trim().toUpperCase().match(/^PROC-(\d{4})-(\d{4,})$/);return match&&Number(match[1])===year?Math.max(max,Number(match[2])):max;},0);
}
/** Assign in input order. Existing valid numbers stay stable; old external keys remain in audit/CSV provenance. */
export function allocateProcessIdentities(incoming:ProcessTask[],existing:ProcessTask[],last:number,year:number,actor:string,forceNew=false){
 let next=Math.max(last,sequenceMaximum(existing,year),forceNew?0:sequenceMaximum(incoming,year));
 const used=new Set(existing.filter(t=>!incoming.some(row=>row.id===t.id)).map(t=>t.processNumber.trim().toUpperCase()));
 if(!Number.isSafeInteger(next)||next<0)throw Error('Sequência de processos inválida.');
 const tasks=incoming.map(task=>{
  const old=task.processNumber,normalized=(task.standardProcessNumber||old).trim().toUpperCase();
  const processNumber=!forceNew&&officialProcessNumber(normalized)&&!used.has(normalized)?normalized:`PROC-${year}-${String(++next).padStart(4,'0')}`;
  if(!officialProcessNumber(processNumber))throw Error('Limite da sequência de processos excedido.');
  used.add(processNumber);
  const taskName=forceNew?(task.taskName?.trim()||standardTaskName(task)):(standardTaskName(task)||task.taskName);
  const changed=old!==processNumber||task.taskName!==taskName;
  return {...task,processNumber,standardProcessNumber:processNumber,taskName,auditLogs:[...(task.auditLogs||[]),...(changed?[{id:`identity-${task.id}-${processNumber}`,taskId:task.id,processNumber,timestamp:new Date().toISOString(),user:actor,action:'Padronização de identificação',previousValue:`${old} | ${task.taskName}`,newValue:`${processNumber} | ${taskName}`,details:'Nome e identificador padronizados; chave externa e histórico original preservados.'}]:[])]};
 });
 return {tasks,lastNumber:next};
}
