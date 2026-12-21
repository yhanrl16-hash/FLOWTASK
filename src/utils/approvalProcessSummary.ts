import type {Priority,ProcessTask,Stage} from '../types';
import {resolveProcessPriority} from './processPriority';
import {hasApprovalForwardingDateTime} from './approvalForwardingPending';

/** Resumo textual, sem informações financeiras ou caminhos presumidos. */
const upper=(value:unknown)=>String(value??'').trim().toLocaleUpperCase('pt-BR');
const pathKeys=new Set(['CAMINHO','CAMINHO DA PASTA','CAMINHO DO PROCESSO','PASTA DO PROCESSO','DIRETORIO DO PROCESSO','CAMINHO REDE']);
const normalize=(value:string)=>upper(value).normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/\s+/g,' ');
export function registeredProcessFolder(task:Pick<ProcessTask,'customFields'|'customFieldLabels'|'comments'>):string{
 for(const [key,value] of Object.entries(task.customFields||{})){
  const label=task.customFieldLabels?.[key]||'';
  if((pathKeys.has(normalize(key))||pathKeys.has(normalize(label)))&&typeof value==='string'&&value.trim())return value.trim();
 }
 return '';
}
export function formatApprovalProcessSummary(task:Pick<ProcessTask,'id'|'category'|'priority'|'clientId'|'clientName'|'quadra'|'lote'|'loteamento'|'enterprise'|'customFields'|'customFieldLabels'|'comments'>,includePriority=true,includeCategory=true,includeFolderPath=true):string{
 const priority=task.priority==='normal'?'NORMAL':task.priority==='baixa'?'BAIXA':task.priority==='alta'?'ALTA':task.priority==='urgente'?'URGENTE':'NÃO INFORMADA';
 const fields=[
  task.clientId? 'ID: '+upper(task.clientId):'ID NÃO INFORMADO',
  upper(task.clientName)||'CLIENTE NÃO INFORMADO',
  task.quadra?'QD '+upper(task.quadra):'',
  task.lote?'LT '+upper(task.lote):'',
  upper(task.loteamento||task.enterprise),
 ].filter(Boolean);
 const commentPath=('comments' in task ? (task.comments||[]).find(comment=>comment.content.startsWith('Caminho do processo: '))?.content.slice('Caminho do processo: '.length) : '')||'';
 const folder=commentPath||registeredProcessFolder(task);
 return [...(includeCategory?['PROCESSO DE '+upper(task.category)]:[]),...(includePriority?['PRIORIDADE '+priority]:[]),fields.join(' - '),...(includeFolderPath?['','CAMINHO: '+(folder?upper(folder):'NÃO CADASTRADO')]:[])].join('\n');
}
/**
 * Prioridades agrupadas uma única vez, da maior urgência para a menor.
 * A numeração continua sequencial entre os grupos; a ordem original dos
 * processos dentro de cada tipo é preservada e IDs duplicados são ignorados.
 * Os tipos são agrupados dentro de cada prioridade, na ordem da primeira ocorrência.
 */
const priorityOrder:Priority[]=['urgente','alta','normal','baixa'];
const priorityHeading:Record<Priority,string>={
 urgente:'URGENTE',alta:'ALTA',normal:'NORMAL',baixa:'BAIXA',
};
const priorityEmoji:Record<Priority,string>={urgente:'🔴',alta:'🟠',normal:'🔵',baixa:'🟢'};
/** O formato comum permite acrescentar detalhes de outro fluxo sem misturá-los à aprovação. */
export function generateGroupedProcessSummary(
 tasks:readonly ProcessTask[],stages:Stage[],now:Date,
 options:{heading:string;excludeRecorded?:boolean;includePriorityEmoji?:boolean;includeFolderPath?:boolean;detailsForProcess?:(task:ProcessTask)=>string},
):string{
 const seen=new Set<string>();
 const groups=new Map<Priority,ProcessTask[]>(
  priorityOrder.map(level=>[level,[]] as [Priority,ProcessTask[]]),
 );
 for(const task of tasks){
  if(!task.id||seen.has(task.id))continue;
  // O processo continua na aba Aprovação, mas deixa SOMENTE o resumo textual
  // quando a data e hora do encaminhamento foram registradas.
  if(options.excludeRecorded!==false&&hasApprovalForwardingDateTime(task))continue;
  seen.add(task.id);
  const priority=resolveProcessPriority(task,stages,now).level;
  groups.get(priority)?.push(task);
 }
 const separator='.'.repeat(72);
 let processNumber=0;
 const output=priorityOrder.flatMap(level=>{
  const rows=groups.get(level)||[];
  if(!rows.length)return [];
  const types=new Map<string,ProcessTask[]>();
  for(const task of rows){
   const type=upper(task.category)||'TIPO NÃO INFORMADO';
   const list=types.get(type)||[];
   list.push(task);types.set(type,list);
  }
  const priority=(options.includePriorityEmoji===false?'':priorityEmoji[level]+' ')+'PRIORIDADE '+priorityHeading[level];
  return [...types].map(([type,items])=>{
   const heading=type==='TIPO NÃO INFORMADO'?type:'PROCESSO DE '+type;
   return priority+' - '+heading+'\n\n'+items.map(task=>{
    const details=options.detailsForProcess?.(task);
    return `${++processNumber}. ${formatApprovalProcessSummary(task,false,false,options.includeFolderPath!==false)}`+(details?'\n\n'+details:'');
   }).join('\n\n'+separator+'\n\n');
  });
 });
 return output.length?options.heading+'\n\n'+output.join('\n\n'+separator+'\n\n'):'';
}

/** Aprovação conserva exatamente seu formato, sem incluir pendências de correção. */
export function generateApprovalProcessesSummary(
 tasks:readonly ProcessTask[],stages:Stage[]=[],now:Date=new Date(),
 options:{includeForwardingPending?:boolean;excludeRecorded?:boolean;includePriorityEmoji?:boolean}={},
):string{
 return generateGroupedProcessSummary(tasks,stages,now,{
  heading:'RESUMO DOS PROCESSOS AGUARDANDO APROVAÇÃO',
  excludeRecorded:options.excludeRecorded,
  includePriorityEmoji:options.includePriorityEmoji,
  includeFolderPath:false,
 });
}
