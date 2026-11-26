import type {ProcessTask} from '../types';
import {repairTextEncoding} from './textEncoding';
const text=(value:unknown)=>repairTextEncoding(String(value||'')).trim().replace(/\s+/g,' ').toUpperCase();
/** Venda integra o rótulo da tarefa, sem modificar o ID canônico no Firestore. */
export const taskSaleNumber=(task:Pick<ProcessTask,'customFields'>):string=>
 String(task.customFields?.['Venda']??'').trim();

/** Preserva nomes manuais e evita repetir o número da venda já exibido. */
export function taskNameWithSale(task:Pick<ProcessTask,'taskName'|'customFields'>):string{
 const name=task.taskName?.trim()||'Tarefa sem nome';
 const sale=taskSaleNumber(task);
 if(!sale)return name;
 if(name.toUpperCase().includes('VENDA: '+sale.toUpperCase()))return name;
 const match=name.match(/^(ID:\s*[^-]+)(\s*-\s*|$)/i);
 if(match)return match[1].trim()+' - VENDA: '+sale+(match[2].trim()? ' - '+name.slice(match[0].length):'');
 return name+' - VENDA: '+sale;
}
type TaskNameSource=Pick<ProcessTask,'clientId'|'clientName'|'quadra'|'lote'> &
 Partial<Pick<ProcessTask,'loteamento'|'customFields'>>;

export function taskNameLoteamento(task:Pick<TaskNameSource,'loteamento'|'customFields'>):string{
 return text(task.loteamento)||text(task.customFields?.['Loteamento cadastrado']);
}

export function taskNameUsesLegacyCompany(task:Pick<ProcessTask,'taskName'|'companySpe'|'enterprise'>):boolean{
 const name=text(task.taskName).replace(/\s+LTDA\.?$/,'');
 const suffixes=[task.companySpe,task.enterprise].map(value=>text(value).replace(/\s+LTDA\.?$/,'')).filter(Boolean);
 return suffixes.some(suffix=>name===suffix||name.endsWith(' - '+suffix));
}

export function standardTaskName(task:TaskNameSource):string{
 const loteamento=taskNameLoteamento(task);
 const identity=[task.clientId&&`ID: ${text(task.clientId)}`,taskSaleNumber(task)&&`VENDA: ${text(taskSaleNumber(task))}`].filter(Boolean).join(' - ');
 return [identity,text(task.clientName),[task.quadra&&`QD ${text(task.quadra)}`,task.lote&&`LT ${text(task.lote)}`].filter(Boolean).join(' '),loteamento].filter(Boolean).join(' - ');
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
