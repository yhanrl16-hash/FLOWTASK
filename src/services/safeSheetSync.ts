import { ProcessTask, Stage } from '../types';
import { fetchTasksFromSpreadsheet, syncAllTasksToSpreadsheet } from './googleSheets';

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
  const mergedSig = signatures(merged, stages);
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
    await syncAllTasksToSpreadsheet(token, sheetId, merged, stages);
  }
  localStorage.setItem(key(sheetId), JSON.stringify(mergedSig));
  return { tasks: merged, uploaded: requiresUpload };
}
