import type { ProcessTask } from '../types';

/** Produz a próxima sequência livre do ano, sem reutilizar números dos processos carregados. */
export function nextProcessNumber(tasks: Pick<ProcessTask, 'processNumber'>[], year = new Date().getFullYear()): string {
  const prefix = `PROC-${year}-`;
  const used = new Set<number>();
  for (const task of tasks) {
    const code = (task.processNumber || '').trim().toUpperCase();
    if (!code.startsWith(prefix)) continue;
    const suffix = code.slice(prefix.length);
    if (/^\d+$/.test(suffix)) used.add(Number(suffix));
  }
  const next = Math.max(0, ...used) + 1;
  return prefix + String(next).padStart(4, '0');
}
export function processNumberExists(tasks: Pick<ProcessTask, 'processNumber'|'id'>[], value: string, ignoreId?: string): boolean {
  return tasks.some(task => task.id !== ignoreId && task.processNumber.trim().toUpperCase() === value.trim().toUpperCase());
}
