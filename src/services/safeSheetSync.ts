import { ProcessTask, Stage } from '../types';
import { fetchTasksFromSpreadsheet, syncAllTasksToSpreadsheet } from './googleSheets';

/**
 * Etapa, timers e histórico pertencem à fonte operacional Firestore.
 * A planilha é uma integração externa e não pode retroceder a etapa atual
 * nem apagar a trilha de aprovações após uma atualização ou recarregamento.
 * Não altera cálculos nem tenta deduzir uma etapa a partir do nome.
 */
export function preserveFirestoreWorkflowState(
  firestoreTask: ProcessTask, sheetTask: ProcessTask
): ProcessTask {
  if(firestoreTask.id!==sheetTask.id||firestoreTask.processNumber!==sheetTask.processNumber)
    throw new Error('Conflito na identidade Obra/Venda do processo: não aplicar etapa externa.');
  return {
    ...sheetTask,
    currentStageId:firestoreTask.currentStageId,
    currentStageStartedAt:firestoreTask.currentStageStartedAt,
    currentStageDeadlineAt:firestoreTask.currentStageDeadlineAt,
    slaPause:firestoreTask.slaPause,
    timers:firestoreTask.timers,
    history:firestoreTask.history,
    approvals:firestoreTask.approvals,
    approvalForwardedAt:firestoreTask.approvalForwardedAt,
    approvalForwardedBy:firestoreTask.approvalForwardedBy,
    approvalEffectiveRegistration:firestoreTask.approvalEffectiveRegistration,
    isOverdueEver:firestoreTask.isOverdueEver,
    completionRegistration:firestoreTask.completionRegistration,
    financeQueueRequest:firestoreTask.financeQueueRequest,
  };
}

// Snapshot per spreadsheet and browser. Never store OAuth credentials here.
type Snapshot = Record<string, string>;
const key = (id: string) => `flowtask_sync_base_v1_${id}`;
const signature = (task: ProcessTask, _stages: Stage[]) => JSON.stringify(task);
const index = (tasks: ProcessTask[], stages: Stage[]): Map<string, ProcessTask> => {
  const result = new Map<string, ProcessTask>();
  for (const task of tasks) {
    const id = task.processNumber?.trim();
    if (!id || result.has(id)) throw new Error('Sincronização bloqueada: processos sem número ou com números duplicados.');
    result.set(id, task);
  }
  return result;
};
const signatures = (tasks: ProcessTask[], stages: Stage[]): Snapshot =>
  Object.fromEntries([...index(tasks, stages)].map(([id, task]) => [id, signature(task, stages)]));

export class SheetSyncConflict extends Error {
  constructor(public readonly ids: string[]) {
    super(`Conflito em ${ids.length} processo(s): ${ids.join(', ')}. Nenhum dado foi enviado. Resolva as diferenças antes de tentar novamente.`);
  }
}

/**
 * Three-way merge using the last successful sync as base.
 * New records on either side are retained. Concurrent edits/deletes are blocked.
 * On first sync, matching IDs with different contents are treated as conflicts.
 */
export async function synchronizeSafely(
  token: string, sheetId: string, local: ProcessTask[], stages: Stage[], assignee: string
): Promise<{ tasks: ProcessTask[]; uploaded: boolean }> {
  const remote = await fetchTasksFromSpreadsheet(token, sheetId, stages, assignee);
  const localMap = index(local, stages), remoteMap = index(remote, stages);
  const localSig = signatures(local, stages), remoteSig = signatures(remote, stages);
  const raw = localStorage.getItem(key(sheetId));
  let base: Snapshot = {};
  if (raw) {
    try { base = JSON.parse(raw) as Snapshot; }
    catch { throw new Error('Histórico de sincronização inválido. Faça backup antes de prosseguir.'); }
  }
  const merged: ProcessTask[] = [];
  const conflicts: string[] = [];
  const ids = new Set([...Object.keys(base), ...Object.keys(localSig), ...Object.keys(remoteSig)]);
  for (const id of ids) {
    const previous = base[id];
    const l = localSig[id], r = remoteSig[id];
    const localChanged = l !== previous, remoteChanged = r !== previous;
    if (l === r) {
      if (localMap.has(id)) merged.push(localMap.get(id)!);
    } else if (localChanged && remoteChanged) {
      conflicts.push(id);
    } else if (localChanged) {
      if (localMap.has(id)) merged.push(localMap.get(id)!);
    } else if (remoteChanged) {
      if (remoteMap.has(id)) merged.push(remoteMap.get(id)!);
    }
  }
  if (conflicts.length) throw new SheetSyncConflict(conflicts);
  // Se a linha da planilha estiver atrasada, manter etapa, timers e aprovações
  // do processo que veio do Firestore antes de calcular o envio à planilha.
  const canonical=merged.map(task=>{
    const current=localMap.get(task.processNumber.trim());
    return current?preserveFirestoreWorkflowState(current,task):task;
  });
  const mergedSig = signatures(canonical, stages);
  const requiresUpload = JSON.stringify(Object.entries(mergedSig).sort()) !==
    JSON.stringify(Object.entries(remoteSig).sort());
  if (requiresUpload) {
    // Best-effort preflight. Google Sheets API does not provide an atomic
    // compare-and-swap for this multi-request write.
    const latest = await fetchTasksFromSpreadsheet(token, sheetId, stages, assignee);
    if (JSON.stringify(Object.entries(signatures(latest, stages)).sort()) !==
        JSON.stringify(Object.entries(remoteSig).sort())) {
      throw new Error('A planilha mudou durante a sincronização. Tente novamente; nenhum envio foi realizado.');
    }
    await syncAllTasksToSpreadsheet(token, sheetId, canonical, stages);
  }
  localStorage.setItem(key(sheetId), JSON.stringify(mergedSig));
  return { tasks: canonical, uploaded: requiresUpload };
}
