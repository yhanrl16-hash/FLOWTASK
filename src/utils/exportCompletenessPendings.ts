import type {PendingItem,ProcessTask,Stage} from '../types';
import {effectiveApprovalTime} from './approvalEffectiveTime';
import {isStageAfterApproval} from './sla';
import {approvalNavigationBucket} from './approvalNavigation';
import {administrativeExportFields,normalizeAdminExportHeaders,ADMIN_EXPORT_OPTIONAL_FIELDS} from './processSpreadsheet';

export const EXPORT_COMPLETENESS_PENDING_PREFIX='export-completeness:';
export const isExportCompletenessPending=(id:string)=>id.startsWith(EXPORT_COMPLETENESS_PENDING_PREFIX);
/** Projeção de completude da planilha, não uma exigência de avanço de etapa.
 * Colunas opcionais não geram pendência; rubricas individuais vazias exportam zero.
 * Zero e NÃO são valores; somente células exigíveis vazias geram pendência. */
export function hasConfirmedApprovalForCompleteness(task:ProcessTask,stages:readonly Stage[],now:Date):boolean{
 const catalog=[...stages];
 return Boolean(effectiveApprovalTime(task,catalog,now)&&(isStageAfterApproval(task.currentStageId,catalog)||approvalNavigationBucket(task,catalog,now)==='approved'));
}
export function exportCompletenessPendings(task:ProcessTask,stages:readonly Stage[],now=new Date()):PendingItem[]{
 const fields=administrativeExportFields(task,stages,now);
 const approved=hasConfirmedApprovalForCompleteness(task,stages,now);
 return normalizeAdminExportHeaders().filter(header=>!(ADMIN_EXPORT_OPTIONAL_FIELDS as readonly string[]).includes(header)&&!(task.category!=='Distrato Unilateral'&&['DATA DA VISTORIA','STATUS DA VISTORIA','VISTORIA COM FOTO'].includes(header))&&String(fields[header]??'').trim()==='').map(header=>({
  id:EXPORT_COMPLETENESS_PENDING_PREFIX+encodeURIComponent(header),
  description:'Exportação — preencher '+header,
  assignee:task.currentAssignee||'A definir',
  createdAt:task.openedAt||'',
  deadline:'',
  status:'pendente',
  notes:approved?'Aprovação efetiva registrada. Pendência informativa, sem bloqueio de etapa.':'Campo vazio na exportação. Conferir aplicabilidade e preencher a fonte real; sem bloqueio de etapa.',
 }));
}
