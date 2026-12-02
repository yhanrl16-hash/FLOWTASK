import type {ProcessRemittance, ProcessTask, Stage} from '../types';
import {validRecordedDelivery} from './processRemittance';
import {isTaskClosed} from './sla';

const normalized = (value: string | undefined): string =>
  (value || '').trim().toLocaleUpperCase('pt-BR');

const time = (value: string | undefined): number => {
  const parsed = Date.parse(value || '');
  return Number.isFinite(parsed) ? parsed : 0;
};

/** Identifica o registro mais recente, sem alterar ou excluir dados da base oficial. */
const lastActivity = (task: ProcessTask): number =>
  Math.max(
    time(task.assignedAt),
    time(task.currentStageStartedAt),
    time(task.archivedAt),
    ...((task.remittances || []).map(row => time(row.sentAt))),
    ...((task.history || []).map(row => time(row.timestamp))),
    ...((task.auditLogs || []).map(row => time(row.timestamp))),
  );

/** A mesma numeração não deve ser exibida duas vezes nem ressuscitar uma cópia antiga. */
export function uniqueProcessesByNumber(tasks: ProcessTask[]): ProcessTask[] {
  const byNumber = new Map<string, ProcessTask>();
  for (const task of tasks) {
    const key = normalized(task.processNumber) || `id:${task.id}`;
    const previous = byNumber.get(key);
    if (!previous || lastActivity(task) >= lastActivity(previous)) byNumber.set(key, task);
  }
  return [...byNumber.values()];
}

/** Remessas antigas permanecem no histórico, mas deixam de ser o destino atual após nova etapa. */
export function activeProcessRemittance(
  task: Pick<ProcessTask, 'remittances' | 'currentStageStartedAt'>
): ProcessRemittance | undefined {
  const latest = (task.remittances || []).reduce<ProcessRemittance | undefined>(
    (chosen, row) => !chosen || time(row.sentAt) > time(chosen.sentAt) ? row : chosen,
    undefined,
  );
  if (!latest) return undefined;
  const stageStarted = time(task.currentStageStartedAt);
  if (stageStarted && time(latest.sentAt) < stageStarted) return undefined;
  return latest;
}

/** A remessa de Arquivo permanece ativa quando o Financeiro recebe outra
 * remessa na mesma etapa. Uma nova etapa (incluindo retorno) encerra o vínculo. */
export function activeArchiveRemittance(task:Pick<ProcessTask,'remittances'|'currentStageStartedAt'>):ProcessRemittance|undefined{
 const started=time(task.currentStageStartedAt);
 return (task.remittances||[]).filter(r=>(r.destination==='Arquivo Geral'||r.destination==='Arquivo & Financeiro')&&time(r.sentAt)>0&&(!started||time(r.sentAt)>=started))
  .reduce<ProcessRemittance|undefined>((latest,row)=>!latest||time(row.sentAt)>time(latest.sentAt)?row:latest,undefined);
}
/** Uma remessa anterior sem horário não comprova entrega. */
export function confirmedArchiveDelivery(task:Pick<ProcessTask,'remittances'|'currentStageStartedAt'>):ProcessRemittance|undefined{
 const latest=activeArchiveRemittance(task);
 return validRecordedDelivery(latest)?latest:undefined;
}
export function hasActualArchiveRecord(task:ProcessTask):boolean{
 return Boolean(activeArchiveRemittance(task)||(task.isArchived===true&&task.archiveDestination!=='Depto Financeiro'));
}

/** Uma remessa para Arquivo & Financeiro deve constar nas duas abas correspondentes. */
export function isRoutedTo(task: ProcessTask, group: 'archive' | 'payments'): boolean {
  const destination = activeProcessRemittance(task)?.destination;
  return group === 'archive'
    ? Boolean(activeArchiveRemittance(task))
    : destination === 'Depto Financeiro' || destination === 'Arquivo & Financeiro';
}

export function isMyPendingProcess(task: ProcessTask, assigneeName: string, stages: Stage[]): boolean {
  if (!assigneeName.trim() || normalized(task.currentAssignee) !== normalized(assigneeName)) return false;
  if (task.isArchived || task.completionRegistration?.registeredAt || isTaskClosed(task.currentStageId, stages)) return false;
  if (activeProcessRemittance(task)) return false;

  const stage = stages.find(row => row.id === task.currentStageId);
  if (!stage) return false;

  // Uma etapa explicitamente vinculada a outra aba deixa de ser "Minhas Tarefas".
  const groups = stage.sidebarGroups?.length ? stage.sidebarGroups : stage.sidebarGroup ? [stage.sidebarGroup] : [];
  if (groups.length) return groups.every(group => group === 'processes');

  // Compatibilidade com etapas antigas, anteriores à configuração das abas.
  return !stage.isApprovalStage && !stage.isPaymentStage && !stage.isFinal &&
    !stage.isCanceled && !['stage-5', 'stage-6', 'stage-8', 'stage-9', 'stage-10'].includes(stage.id);
}

/** Lista única e pendente, com a mesma regra para a tela e o contador do menu. */
export function getMyPendingTasks(tasks: ProcessTask[], assigneeName: string, stages: Stage[]): ProcessTask[] {
  return uniqueProcessesByNumber(tasks).filter(task => isMyPendingProcess(task, assigneeName, stages));
}
