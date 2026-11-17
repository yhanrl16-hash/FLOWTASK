import type {ProcessTask} from '../types';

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
export function formatApprovalProcessSummary(task:Pick<ProcessTask,'id'|'category'|'priority'|'clientId'|'clientName'|'quadra'|'lote'|'loteamento'|'enterprise'|'customFields'|'customFieldLabels'|'comments'>):string{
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
 return ['PROCESSO DE '+upper(task.category),'PRIORIDADE '+priority,fields.join(' - '),'','CAMINHO: '+(folder?upper(folder):'NÃO CADASTRADO')].join('\n');
}
/** Uma entrada por ID de processo, na ordem recebida da aba oficial. */
export function generateApprovalProcessesSummary(tasks:readonly ProcessTask[]):string{
 const seen=new Set<string>();
 const sections=tasks.filter(task=>{
  if(!task.id||seen.has(task.id))return false;
  seen.add(task.id);return true;
 }).map((task,index)=>`${index+1}. ${formatApprovalProcessSummary(task)}`);
 // Separador textual para permanecer visível também ao copiar/editar o resumo.
 const separator='.'.repeat(72);
 return sections.length?'RESUMO DOS PROCESSOS AGUARDANDO APROVAÇÃO\n\n'+sections.join('\n\n'+separator+'\n\n'):'';
}
