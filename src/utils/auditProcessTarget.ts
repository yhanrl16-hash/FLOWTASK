import type {AuditLogEntry,ProcessTask} from '../types';

/** Fonte canônica para o destino do clique na auditoria.
 * Nunca associar uma venda/processo por correspondência parcial, nem
 * escolher arbitrariamente entre registros duplicados.
 */
export function auditProcessTarget(
 log:Pick<AuditLogEntry,'taskId'|'processNumber'>,
 tasks:readonly ProcessTask[],
):ProcessTask|null{
 const id=log.taskId?.trim();
 if(id){
  const matches=tasks.filter(task=>task.id===id);
  return matches.length===1?matches[0]:null;
 }
 const number=log.processNumber?.trim();
 if(!number)return null;
 const matches=tasks.filter(task=>task.processNumber===number);
 return matches.length===1?matches[0]:null;
}
