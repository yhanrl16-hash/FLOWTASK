import type {ProcessTask,Stage} from '../types';
import {isAwaitingApprovalForwarding} from './approvalForwardingPending';
const timestamp=(value:unknown):number|null=>{
 if(typeof value!=='string'||!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d+)?(?:Z|[+-]\d{2}:\d{2})$/i.test(value))return null;
 const d=Date.parse(value),day=Date.parse(value.slice(0,10)+'T00:00:00Z');
 return Number.isFinite(d)&&Number.isFinite(day)&&new Date(day).toISOString().slice(0,10)===value.slice(0,10)?d:null;
};
export function validateEffectiveApprovalTime(task:Pick<ProcessTask,'approvalForwardedAt'>,iso:string,now:Date):string{
 const time=timestamp(iso),forwarded=timestamp(task.approvalForwardedAt);
 if(time===null||!Number.isFinite(now.getTime()))return 'Informe data e hora válidas da aprovação.';
 if(time>now.getTime())return 'A aprovação não pode estar no futuro.';
 if(forwarded!==null&&time<forwarded)return 'A aprovação não pode ser anterior ao encaminhamento registrado.';
 return '';
}
/** Um registro manual descreve um fato externo; nunca concede aprovação no workflow.
 * O evento explícito do FLOWTASK é alternativa somente fora da etapa de espera,
 * na rodada compatível com o encaminhamento; reprovação/correção não é aprovação. */
export function effectiveApprovalTime(task:ProcessTask,stages:readonly Stage[],now:Date):{at:string;source:string;actor:string}|null{
 const manual=task.approvalEffectiveRegistration;
 if(manual)return validateEffectiveApprovalTime(task,manual.approvedAt,now)?null:{at:manual.approvedAt,source:'Informado manualmente',actor:manual.registeredBy};
 if(isAwaitingApprovalForwarding(task,stages))return null;
 const latest=(task.approvals||[]).filter(a=>timestamp(a.decidedAt)!==null).reduce<ProcessTask['approvals'][number]|undefined>((best,a)=>!best||Date.parse(a.decidedAt)>Date.parse(best.decidedAt)?a:best,undefined);
 if(latest?.decision!=='aprovado'||validateEffectiveApprovalTime(task,latest.decidedAt,now))return null;
 return {at:latest.decidedAt,source:'Decisão registrada no FLOWTASK',actor:latest.deciderName};
}
