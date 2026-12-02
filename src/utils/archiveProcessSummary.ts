import {taskNameWithSale,standardTaskName} from './processIdentity';
import type {ProcessTask,Stage} from '../types';
import {registeredProcessFolder} from './approvalProcessSummary';
import {isProcessInNavigationGroup} from './processNavigationCounts';

/** Somente processos efetivamente arquivados, remetidos ou nas etapas
 * configuradas para o Arquivo; conclusão em outra aba não implica remessa. */
export function filterArchiveSummaryProcesses(
  tasks:readonly ProcessTask[],stages:readonly Stage[],
):ProcessTask[]{
 const seen=new Set<string>();
 return tasks.filter(task=>{
  if(!task.id||seen.has(task.id)||!isProcessInNavigationGroup(task,[...stages],'archive'))return false;
  seen.add(task.id);return true;
 });
}

export function formatArchiveProcessSummary(task:ProcessTask,_stages:readonly Stage[]):string{
 const commentPath=(task.comments||[]).find(comment=>comment.content.startsWith('Caminho do processo: '))?.content.slice('Caminho do processo: '.length).trim()||'';
 const folder=commentPath||registeredProcessFolder(task);
 const id=task.taskName?.trim()?taskNameWithSale(task):standardTaskName(task);
 return (id||'ID: NÃO INFORMADO')+'\n\nCAMINHO: '+(folder||'NÃO CADASTRADO');
}

/** Resumo editável baseado exclusivamente nos processos enviados à aba Arquivo. */
export function generateArchiveProcessesSummary(tasks:readonly ProcessTask[],stages:readonly Stage[]):string{
 const eligible=filterArchiveSummaryProcesses(tasks,stages);
 if(!eligible.length)return '';
 return 'RESUMO DOS PROCESSOS ENCAMINHADOS PARA O ARQUIVO\n\n'+
  eligible.map(task=>formatArchiveProcessSummary(task,stages)).join('\n\n'+'.'.repeat(72)+'\n\n');
}
