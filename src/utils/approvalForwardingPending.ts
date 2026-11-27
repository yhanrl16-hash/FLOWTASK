import type {PendingItem,ProcessTask,Stage} from '../types';
import {hasApprovalForwardingDateTime,isApprovalSlaStage} from './approvalSlaStart';
import {SLA_MS} from './sla';
import {addWorkingMs} from './slaWorkSchedule';
export {hasApprovalForwardingDateTime} from './approvalSlaStart';

export const APPROVAL_FORWARDING_PENDING_ID='approval-forwarding:date-time';
export const APPROVAL_FORWARDING_PENDING_LABEL='Informar data e hora do encaminhamento para aprovação';

/** Apenas os processos da aba oficial Aguardando Aprovação exigem a informação. */
export const isAwaitingApprovalForwarding=(task:ProcessTask,stages:readonly Stage[]):boolean=>
 isApprovalSlaStage(task.currentStageId,stages);

/** Não tomar a data de entrada na etapa, histórico ou relógio SLA por comprovação. */
export function missingApprovalForwardingDateTime(task:ProcessTask,stages:readonly Stage[]):boolean{
 return isAwaitingApprovalForwarding(task,stages)&&!hasApprovalForwardingDateTime(task);
}
/** O input datetime-local contém hora local do navegador; guardar o instante ISO. */
export function approvalLocalDateTimeToIso(input:string):string|null{
 if(!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(input))return null;
 const d=new Date(input);
 if(!Number.isFinite(d.getTime()))return null;
 const parts=[d.getFullYear(),String(d.getMonth()+1).padStart(2,'0'),String(d.getDate()).padStart(2,'0')];
 const normalized=parts.join('-')+'T'+String(d.getHours()).padStart(2,'0')+':'+String(d.getMinutes()).padStart(2,'0');
 return normalized===input?d.toISOString():null;
}
export function approvalIsoToLocalDateTime(iso:string|undefined):string{
 if(!iso||!Number.isFinite(Date.parse(iso)))return '';
 const date=new Date(iso);
 return date.getFullYear()+'-'+String(date.getMonth()+1).padStart(2,'0')+'-'+
  String(date.getDate()).padStart(2,'0')+'T'+String(date.getHours()).padStart(2,'0')+':'+
  String(date.getMinutes()).padStart(2,'0');
}
const pendingTemplate=(task:ProcessTask,at:string):PendingItem=>({
 id:APPROVAL_FORWARDING_PENDING_ID,
 description:APPROVAL_FORWARDING_PENDING_LABEL,
 assignee:task.currentAssignee||'Aprovação',
 createdAt:task.currentStageStartedAt||at,
 deadline:task.currentStageDeadlineAt||task.currentStageStartedAt||at,
 stageId:task.currentStageId,
 status:'pendente',
});

/** Pendência virtual para processos já encaminhados antes desta funcionalidade. */
export function visibleApprovalForwardingPending(
 task:ProcessTask,stages:readonly Stage[],at:string=new Date().toISOString(),
):PendingItem|null{
 if(!missingApprovalForwardingDateTime(task,stages))return null;
 const saved=(task.pendings||[]).find(p=>p.id===APPROVAL_FORWARDING_PENDING_ID);
 return {...pendingTemplate(task,at),...saved,
  status:'pendente',completedAt:undefined,
  description:APPROVAL_FORWARDING_PENDING_LABEL};
}

/**
 * Sincroniza o registro real no array de pendências ao entrar/sair da aba
 * Aprovação ou salvar a data. Não cria datas de encaminhamento fictícias.
 */
export function synchronizeApprovalForwardingPending(
 task:ProcessTask,stages:readonly Stage[],at:string=new Date().toISOString(),
 previous?:ProcessTask,
):ProcessTask{
 const inApproval=isAwaitingApprovalForwarding(task,stages);
 const entering=Boolean(previous&&inApproval&&!isAwaitingApprovalForwarding(previous,stages));
 // Novo encaminhamento: não aceitar a data de uma rodada de aprovação anterior.
 let normalized=entering?{...task,approvalForwardedAt:undefined,approvalForwardedBy:undefined,approvalEffectiveRegistration:undefined}:task;
 const present=(normalized.pendings||[]).find(p=>p.id===APPROVAL_FORWARDING_PENDING_ID);
 const valid=hasApprovalForwardingDateTime(normalized);
 if(inApproval&&normalized.approvalForwardedAt!==previous?.approvalForwardedAt){
  normalized={...normalized,slaPause:undefined,
   currentStageDeadlineAt:valid?addWorkingMs(normalized.approvalForwardedAt!,SLA_MS).toISOString():''};
 }
 if(inApproval&&entering&&!valid)normalized={...normalized,currentStageDeadlineAt:''};
 if(!inApproval){
  if(!present||present.status==='concluida'||present.status==='cancelada')return normalized;
  return {...normalized,pendings:(normalized.pendings||[]).map(p=>
   p.id===APPROVAL_FORWARDING_PENDING_ID?{...p,status:'cancelada' as const}:p)};
 }
 if(!present&&valid)return normalized;
 const desired=valid?'concluida' as const:'pendente' as const;
 const next:PendingItem=present
  ?{...present,status:desired,description:APPROVAL_FORWARDING_PENDING_LABEL,
    ...(valid?{completedAt:present.status==='concluida'&&present.completedAt?present.completedAt:at}:{completedAt:undefined})}
  :{...pendingTemplate(normalized,at),status:desired,
    ...(valid?{completedAt:at}:{})};
 if(present&&JSON.stringify(present)===JSON.stringify(next))return normalized;
 return {...normalized,pendings:present?(normalized.pendings||[]).map(p=>
  p.id===APPROVAL_FORWARDING_PENDING_ID?next:p):[...(normalized.pendings||[]),next]};
}
