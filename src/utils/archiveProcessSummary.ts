import type {ProcessTask,Stage} from '../types';
import {formatApprovalProcessSummary} from './approvalProcessSummary';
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

export function formatArchiveProcessSummary(task:ProcessTask,stages:readonly Stage[]):string{
 const stage=stages.find(item=>item.id===task.currentStageId);
 const archiveRemittance=task.remittances?.find(row=>
   row.destination==='Arquivo Geral'||row.destination==='Arquivo & Financeiro');
 const destination=archiveRemittance?.destination||task.archiveDestination;
 const status=task.isArchived?'ARQUIVADO'
   :archiveRemittance?'ENCAMINHADO AO '+archiveRemittance.destination.toLocaleUpperCase('pt-BR')
   :stage?'EM ETAPA DO ARQUIVO: '+stage.name.toLocaleUpperCase('pt-BR')
   :'EM ETAPA DO ARQUIVO';
 const detail=destination&&!archiveRemittance&&!task.isArchived?' | DESTINO: '+destination.toLocaleUpperCase('pt-BR'):'';
 return formatApprovalProcessSummary(task)+'\nSITUAÇÃO NO ARQUIVO: '+status+detail;
}

/** Resumo editável baseado exclusivamente nos processos enviados à aba Arquivo. */
export function generateArchiveProcessesSummary(tasks:readonly ProcessTask[],stages:readonly Stage[]):string{
 const eligible=filterArchiveSummaryProcesses(tasks,stages);
 if(!eligible.length)return '';
 return 'RESUMO DOS PROCESSOS ENCAMINHADOS PARA O ARQUIVO\n\n'+
  eligible.map(task=>formatArchiveProcessSummary(task,stages)).join('\n\n'+'.'.repeat(72)+'\n\n');
}
