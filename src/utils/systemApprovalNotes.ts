import type {ProcessTask,Stage} from '../types';
import {generateGroupedProcessSummary} from './approvalProcessSummary';
import {savedProcessFolderPath} from './processFolderPathPending';
import {getApprovalNavigationBuckets} from './approvalNavigation';
import {hasApprovalForwardingDateTime} from './approvalForwardingPending';

/**
 * Notas virtuais produzidas exclusivamente da lista de processos sincronizada.
 * Não pertencem às coleções editáveis flowtaskSharedNotes/flowtaskUserNotes.
 */
export type SystemApprovalNote={
  readonly id:'system-approvals-ready';
  readonly kind:'ready';
  readonly systemGenerated:true;
  readonly title:string;
  readonly content:string;
  readonly color:string;
  readonly count:number;
  readonly updatedAt:'';
};

const normalize=(value:string)=>value.normalize('NFD').replace(/[\u0300-\u036f]/g,'').trim().toLowerCase();

const isConferenceStage=(task:ProcessTask,stages:readonly Stage[]):boolean=>{
  const current=stages.find(stage=>stage.id===task.currentStageId);
  // Nome atual do catálogo: "Em Conferência", incluindo variações de acento.
  // "Aguardando Conferência" não significa que a conferência já começou.
  return Boolean(current&&/\bem conferencia\b/.test(normalize(current.name)));
};

function asSystemNote(
  tasks:readonly ProcessTask[],
):SystemApprovalNote{
  const title='Processos prontos para aprovação';
  const heading='RESUMO DOS PROCESSOS AGUARDANDO APROVAÇÃO';
  const generated=generateGroupedProcessSummary(tasks,[],new Date(),{
    heading,excludeRecorded:true,includePriorityEmoji:true,includeFolderPath:false,
    detailsForProcess:task=>'CAMINHO: '+(savedProcessFolderPath(task)||'NÃO CADASTRADO'),
  });
  return {
    id:'system-approvals-ready',
    kind:'ready',systemGenerated:true,title,count:new Set(tasks.map(task=>task.id)).size,
    color:'#a7f3d0',updatedAt:'',
    content:generated
      ?generated
      :heading+'\n\nNenhum processo nesta situação.',
  };
}

/**
 * A lista "prontos" vem da mesma fonte oficial da aba Aprovações.
 * Processos cuja etapa vigente é "Em Conferência" não integram a nota
 * de aprovação; a nota de conferência tem gerador próprio.
 * Os itens são deduplicados e numerados pelo resumo canônico (1., 2., ...).
 */
export function buildSystemApprovalNotes(
  tasks:readonly ProcessTask[],stages:readonly Stage[],
):readonly [SystemApprovalNote]{
  // Usar a mesma regra de exclusão do resumo de Aprovação: após registrar
  // data e hora, a entrada deixa a nota de aprovação, sem alterar o processo.
  const unique=[...new Map(tasks.filter(task=>task.id&&!task.isArchived&&!hasApprovalForwardingDateTime(task))
    .map(task=>[task.id,task] as const)).values()];
  const conference=unique.filter(task=>isConferenceStage(task,stages));
  const conferenceIds=new Set(conference.map(task=>task.id));
  const ready=getApprovalNavigationBuckets(unique,[...stages],new Date()).pending
    .filter(task=>!conferenceIds.has(task.id));
  return [asSystemNote(ready)];
}
