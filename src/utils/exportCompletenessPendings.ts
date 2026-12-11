import type {PendingItem,ProcessTask,Stage} from '../types';
import {administrativeExportFields,normalizeAdminExportHeaders} from './processSpreadsheet';

export const EXPORT_COMPLETENESS_PENDING_PREFIX='export-completeness:';
export const isExportCompletenessPending=(id:string)=>id.startsWith(EXPORT_COMPLETENESS_PENDING_PREFIX);
/** Projeção de completude da planilha, não uma exigência de avanço de etapa.
 * Todo cabeçalho normalizado é conferido, inclusive campos ainda não aplicáveis.
 * Zero e NÃO são valores; apenas células vazias geram pendência. */
export function exportCompletenessPendings(task:ProcessTask,stages:readonly Stage[],now=new Date()):PendingItem[]{
 const fields=administrativeExportFields(task,stages,now);
 return normalizeAdminExportHeaders().filter(header=>String(fields[header]??'').trim()==='').map(header=>({
  id:EXPORT_COMPLETENESS_PENDING_PREFIX+encodeURIComponent(header),
  description:'Exportação — preencher '+header,
  assignee:task.currentAssignee||'A definir',
  createdAt:task.openedAt||'',
  deadline:'',
  status:'pendente',
  notes:'Campo vazio na planilha de exportação. Conferir aplicabilidade e preencher a fonte real quando cabível.',
 }));
}
