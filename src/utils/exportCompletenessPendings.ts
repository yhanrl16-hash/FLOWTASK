import type {PendingItem,ProcessTask,Stage} from '../types';
import {effectiveApprovalTime} from './approvalEffectiveTime';
import {isStageAfterApproval} from './sla';
import {approvalNavigationBucket} from './approvalNavigation';
import {normalizeProcessFieldLabel} from './processCustomFieldDeduplication';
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
/** Envio e decisão são eventos distintos. Estar na fila Pendentes de envio
 * ou em etapa posterior isoladamente não prova que houve aprovação. */
export function exportApprovalMilestones(task:ProcessTask,stages:readonly Stage[],now:Date){
 const stage=stages.find(s=>s.id===task.currentStageId);
 const normalized=(v:string|undefined)=>normalizeProcessFieldLabel(v||'');
 const isApproved=(v:string|undefined)=>/^(PROCESSO APROVADO|APROVADO|APROVADA|APROVADOS)$/.test(normalized(v));
 const isSent=(v:string|undefined)=>/^(ENVIADO PARA APROVACAO|ENVIADOS PARA APROVACAO|ENCAMINHADO PARA APROVACAO|PROCESSO ENCAMINHADO PARA APROVACAO|PROCESSO ENVIADO PARA APROVACAO)$/.test(normalized(v));
 const history=(task.history||[]).filter(h=>Number.isFinite(Date.parse(h.timestamp))&&Date.parse(h.timestamp)<=now.getTime()&&!/importa/i.test(h.reason||''));
 const decisions=(task.approvals||[]).filter(d=>!d.decidedAt||!Number.isFinite(Date.parse(d.decidedAt))||Date.parse(d.decidedAt)<=now.getTime()).slice().sort((a,b)=>(Date.parse(b.decidedAt)||0)-(Date.parse(a.decidedAt)||0));
 const latest=decisions[0];
 const bucket=approvalNavigationBucket(task,[...stages],now);
 const confirmed=Boolean(effectiveApprovalTime(task,stages,now));
 const rejected=latest&&latest.decision!=='aprovado';
 const approved=confirmed||isApproved(stage?.name)||(!rejected&&(latest?.decision==='aprovado'||history.some(h=>isApproved(h.newStageName)||/^DECISAO DE APROVACAO APROVADO\b/.test(normalized(h.reason)))));
 const forwarded=approved||bucket==='sent'||Boolean(task.approvalForwardedAt)||decisions.length>0||isSent(stage?.name)||history.some(h=>isSent(h.newStageName)||isSent(h.reason))||
 (task.auditLogs||[]).some(a=>/^(REGISTRO DE ENCAMINHAMENTO PARA APROVACAO|ENCAMINHAMENTO INFORMADO NA PENDENCIA|DATA E HORA DE ENCAMINHAMENTO REMOVIDAS)$/.test(normalized(a.action)));
 return {forwarded,approved};
}
/** A referência de pagamento só é exigível a partir da Programação Financeira.
 * A ordem vem do catálogo atual, não do histórico nem de IDs fixos.
 * Se o limite ou a etapa atual não estiver disponível, não gerar cobrança prematura. */
export function isPaymentReferenceRequiredForExport(task:Pick<ProcessTask,'currentStageId'>,stages:readonly Stage[]):boolean{
 const current=stages.find(stage=>stage.id===task.currentStageId);
 const programming=stages.filter(stage=>normalizeProcessFieldLabel(stage.name)==='PROGRAMACAO FINANCEIRA'&&Number.isFinite(stage.order));
 return Boolean(current&&Number.isFinite(current.order)&&programming.length&&current.order>=Math.min(...programming.map(stage=>stage.order)));
}
export function exportCompletenessPendings(task:ProcessTask,stages:readonly Stage[],now=new Date()):PendingItem[]{
 const fields=administrativeExportFields(task,stages,now);
 const approved=hasConfirmedApprovalForCompleteness(task,stages,now);
 const milestones=exportApprovalMilestones(task,stages,now);
 return normalizeAdminExportHeaders().filter(header=>header!=='STATUS DO PROCESSO DE DISTRATO'&&!(ADMIN_EXPORT_OPTIONAL_FIELDS as readonly string[]).includes(header)&&
  (header!=='DATA E HORA DA LIBERAÇÃO DO DISTRATO (PARA APOVAÇÃO).'||milestones.forwarded)&&
  (header!=='DATA E HORA DA APROVAÇÃO'||milestones.approved)&&
  (header!=='PROCESSOS DE PGTO'||isPaymentReferenceRequiredForExport(task,stages))&&String(fields[header]??'').trim()==='').map(header=>({
  id:EXPORT_COMPLETENESS_PENDING_PREFIX+encodeURIComponent(header),
  description:'Exportação — preencher '+header,
  assignee:task.currentAssignee||'A definir',
  createdAt:task.openedAt||'',
  deadline:'',
  status:'pendente',
  notes:approved?'Aprovação efetiva registrada. Pendência informativa, sem bloqueio de etapa.':'Campo vazio na exportação. Conferir aplicabilidade e preencher a fonte real; sem bloqueio de etapa.',
 }));
}
