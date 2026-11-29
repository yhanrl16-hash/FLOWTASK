import type { SLAStatus, Stage, ProcessTask } from '../types';
import {hasApprovalForwardingDateTime,isApprovalSlaStage} from './approvalSlaStart';
import {addWorkingMs,calculateWorkingMsBetween,hasExceptionalSaturdayBetween} from './slaWorkSchedule';

export const SLA_HOURS = 48;
export const SLA_MS = SLA_HOURS * 60 * 60 * 1000; // 172,800,000 ms

export interface SLACalculation {
  status: SLAStatus;
  statusLabel: string;
  remainingMs: number;
  elapsedMs: number;
  delayMs: number;
  isOverdue: boolean;
  formattedRemaining: string;
  formattedElapsed: string;
  formattedDelay?: string;
  badgeClass: string;
  progressPercent: number;
}

export function isTaskCompletedOrFinal(stageId: string, stages: Stage[] = []): boolean {
  const stage = stages.find((s) => s.id === stageId);
  return Boolean(stage?.isFinal || stageId === 'stage-10' || stageId === 'stage-11');
}

export function isTaskCanceled(stageId: string, stages: Stage[] = []): boolean {
  const stage = stages.find((s) => s.id === stageId);
  return Boolean(stage?.isCanceled || stageId === 'stage-12');
}

export function isTaskClosed(stageId: string, stages: Stage[] = []): boolean {
  return isTaskCompletedOrFinal(stageId, stages) || isTaskCanceled(stageId, stages);
}

/** Aprovado não deve permanecer como pendência vencida de SLA.
 * Uma aprovação posterior substitui decisões anteriores; aguardar aprovação
 * não conta como aprovação efetiva.
 */
export function isTaskApproved(task:Pick<ProcessTask,'approvals'|'currentStageId'|'completionRegistration'>,stages:Stage[]=[]):boolean {
 if(task.completionRegistration?.stageId===task.currentStageId)return true;
 const stage=stages.find(item=>item.id===task.currentStageId);
 if(stage && /^(aprovad[oa]s?|processo aprovado)$/i.test(stage.name.trim()))return true;
 const decisions=task.approvals||[];
 const latest=decisions.reduce<(typeof decisions)[number]|undefined>((chosen,item)=>{
  if(!chosen)return item;
  return (Date.parse(item.decidedAt)||0)>=(Date.parse(chosen.decidedAt)||0)?item:chosen;
 },undefined);
 return latest?.decision==='aprovado';
}
/** O SLA de 48 horas é exigível até a última etapa de aprovação.
 * A sequência é configurável: usa a posição (order), não o ID da etapa.
 * Se não houver etapa de aprovação identificável, preserva a regra anterior
 * em vez de supor um limite incorreto.
 */
export function isStageAfterApproval(stageId:string,stages:Stage[]=[]):boolean {
 const stage=stages.find(item=>item.id===stageId);
 if(!stage)return false;
 const approvalStages=stages.filter(item=>item.isApprovalStage||/aprova[çc][aã]o/i.test(item.name));
 if(!approvalStages.length)return false;
 const lastApprovalOrder=Math.max(...approvalStages.map(item=>item.order));
 return stage.order>lastApprovalOrder;
}
/** Configuração única para a etapa: registros antigos sem a opção mantêm o SLA vigente. */
export function isStageSlaEnabled(stageId:string,stages:Stage[]=[]):boolean {
 return stages.find(stage=>stage.id===stageId)?.countsSla!==false;
}
export function isTaskSlaExempt(task:Pick<ProcessTask,'approvals'|'currentStageId'|'completionRegistration'|'approvalForwardedAt'>,stages:Stage[]=[]):boolean {
 return (isApprovalSlaStage(task.currentStageId,stages)&&!hasApprovalForwardingDateTime(task))||!isStageSlaEnabled(task.currentStageId,stages)||isTaskClosed(task.currentStageId,stages)||isStageAfterApproval(task.currentStageId,stages)||isTaskApproved(task,stages);
}

export function calculateSLA(
  startedAtISO: string,
  now: Date = new Date(),
  isCompletedStage: boolean = false,
  pause?: {pausedAt?:string;totalPausedMs:number}
): SLACalculation {
  const rawStarted = startedAtISO ? new Date(startedAtISO).getTime() : Date.now();
  const startedAt = Number.isNaN(rawStarted) ? Date.now() : rawStarted;
  const currentNow = now instanceof Date && !Number.isNaN(now.getTime()) ? now.getTime() : Date.now();
  const pausedSince = pause?.pausedAt ? new Date(pause.pausedAt).getTime() : NaN;
  const effectiveNow = Number.isFinite(pausedSince) ? Math.min(currentNow,pausedSince) : currentNow;
  const accumulatedPause = Math.max(0,pause?.totalPausedMs||0);
  // Somente os intervalos de expediente configurados entram na contagem.
  const elapsedMs = Math.max(0,calculateWorkingMsBetween(new Date(startedAt),new Date(effectiveNow))-accumulatedPause);
  const remainingMs = SLA_MS-elapsedMs;


  if (isCompletedStage) {
    return {
      status: 'dentro_do_prazo',
      statusLabel: 'Concluído',
      remainingMs: 0,
      elapsedMs,
      delayMs: 0,
      isOverdue: false,
      formattedRemaining: 'Concluído',
      formattedElapsed: formatDuration(elapsedMs),
      formattedDelay: undefined,
      badgeClass: 'bg-slate-100 text-slate-700 border-slate-300 font-semibold',
      progressPercent: 100,
    };
  }

  const isOverdue = remainingMs <= 0;
  const delayMs = isOverdue ? Math.abs(remainingMs) : 0;

  let status: SLAStatus = 'dentro_do_prazo';
  let statusLabel = 'Dentro do prazo';
  let badgeClass = 'bg-emerald-50 text-emerald-700 border-emerald-200';

  if (isOverdue) {
    status = 'prazo_vencido';
    statusLabel = 'PRAZO VENCIDO';
    badgeClass = 'bg-rose-100 text-rose-800 border-rose-300 font-bold animate-pulse';
  } else if (remainingMs < 4 * 60 * 60 * 1000) {
    status = 'vencendo';
    statusLabel = 'Vencendo (< 4h)';
    badgeClass = 'bg-amber-100 text-amber-800 border-amber-300 font-semibold';
  } else if (remainingMs < 12 * 60 * 60 * 1000) {
    status = 'proximo_do_vencimento';
    statusLabel = 'Próximo do vencimento';
    badgeClass = 'bg-yellow-50 text-yellow-800 border-yellow-200';
  }

  if (Number.isFinite(pausedSince)) {
    // Enquanto pausado não é atraso ativo: mantém o tempo já decorrido e o
    // saldo congelado, mas suspende alertas e contadores de vencimento.
    // Ao retomar, totalPausedMs desloca o prazo sem perder o atraso anterior.
    return {status:'dentro_do_prazo',statusLabel:'SLA pausado',remainingMs,elapsedMs,delayMs:0,isOverdue:false,formattedRemaining:'0h 00min 00s',formattedElapsed:formatDuration(elapsedMs),formattedDelay:undefined,badgeClass:'bg-sky-100 text-sky-900 border-sky-300 font-semibold',progressPercent:Math.min(100,Math.round(elapsedMs/SLA_MS*100))};
  }
  const progressPercent = Math.min(100, Math.round((elapsedMs / SLA_MS) * 100));

  return {
    status,
    statusLabel,
    remainingMs,
    elapsedMs,
    delayMs,
    isOverdue,
    formattedRemaining: formatTimeCountdown(remainingMs),
    formattedElapsed: formatDuration(elapsedMs),
    formattedDelay: isOverdue ? formatDuration(delayMs) : undefined,
    badgeClass,
    progressPercent,
  };
}

/** Snapshot de SLA para todos os painéis.
 * Nas etapas depois da aprovação não existe prazo nem atraso, mas o tempo
 * decorrido permanece disponível em formattedElapsed.
 */
export function processSlaDeadline(task:Pick<ProcessTask,'currentStageId'|'currentStageDeadlineAt'|'currentStageStartedAt'|'approvalForwardedAt'|'slaPause'>,stages:readonly Stage[]):string{
 if(!isApprovalSlaStage(task.currentStageId,stages)){
  if(task.currentStageStartedAt&&hasExceptionalSaturdayBetween(task.currentStageStartedAt,task.currentStageDeadlineAt))return addWorkingMs(task.currentStageStartedAt,SLA_MS+(task.slaPause?.totalPausedMs||0)).toISOString();
  return task.currentStageDeadlineAt;
 }
 if(!hasApprovalForwardingDateTime(task))return '';
 return addWorkingMs(task.approvalForwardedAt!,SLA_MS+(task.slaPause?.totalPausedMs||0)).toISOString();
}

export function calculateProcessSLA(
 task:Pick<ProcessTask,'approvals'|'currentStageId'|'completionRegistration'|'currentStageStartedAt'|'slaPause'|'openedAt'|'processCalculationDate'|'approvalForwardedAt'>,
 stages:Stage[],
 now:Date=new Date()
):SLACalculation {
 const postApproval=isStageAfterApproval(task.currentStageId,stages);
 const disabledBySetting=!isStageSlaEnabled(task.currentStageId,stages);
 const approvalStage=isApprovalSlaStage(task.currentStageId,stages);
 const waiting=approvalStage&&!hasApprovalForwardingDateTime(task);
 const slaStart=approvalStage&&task.approvalForwardedAt?task.approvalForwardedAt:task.currentStageStartedAt||task.processCalculationDate||task.openedAt;
 const base=calculateSLA(waiting?now.toISOString():slaStart,now,isTaskSlaExempt(task,stages),waiting?undefined:task.slaPause);
 return waiting||postApproval||disabledBySetting ? {
  ...base,
  statusLabel:waiting?'SLA aguardando data de encaminhamento':postApproval?'Sem SLA — após aprovação':'Sem SLA — etapa configurada',
  formattedRemaining:'Sem SLA',
  badgeClass:'bg-sky-100 text-sky-900 border-sky-300 font-semibold',
 } : base;
}

export function formatTimeCountdown(remainingMs: number): string {
  if (isNaN(remainingMs)) return '0h 00min 00s';
  const isNegative = remainingMs < 0;
  const totalSeconds = Math.floor(Math.abs(remainingMs) / 1000);

  const hours = Math.floor(totalSeconds / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;

  const prefix = isNegative ? 'Atrasado: -' : '';
  return `${prefix}${hours}h ${String(minutes).padStart(2, '0')}min ${String(seconds).padStart(2, '0')}s`;
}

export function formatShortTimer(remainingMs: number): { text: string; isOverdue: boolean } {
  if (isNaN(remainingMs)) {
    return {
      text: '0h 0m',
      isOverdue: false,
    };
  }
  if (remainingMs <= 0) {
    const overdueMs = Math.abs(remainingMs);
    const totalHours = Math.floor(overdueMs / (1000 * 60 * 60));
    const totalMins = Math.floor((overdueMs % (1000 * 60 * 60)) / (1000 * 60));
    return {
      text: `-${totalHours}h ${totalMins}m`,
      isOverdue: true,
    };
  }

  const hours = Math.floor(remainingMs / (1000 * 60 * 60));
  const minutes = Math.floor((remainingMs % (1000 * 60 * 60)) / (1000 * 60));
  return {
    text: `${hours}h ${minutes}m`,
    isOverdue: false,
  };
}

export function formatDuration(durationMs: number): string {
  const totalSeconds = Math.floor(durationMs / 1000);
  const hours = Math.floor(totalSeconds / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  if (hours === 0 && minutes === 0) return `${totalSeconds}s`;
  if (hours === 0) return `${minutes}min`;
  return `${hours}h ${minutes}min`;
}

export function formatDateTime(isoString?: string): string {
  if (!isoString) return '-';
  try {
    const date = new Date(isoString);
    if (isNaN(date.getTime())) return '-';
    const day = String(date.getDate()).padStart(2, '0');
    const month = String(date.getMonth() + 1).padStart(2, '0');
    const year = date.getFullYear();
    const hours = String(date.getHours()).padStart(2, '0');
    const minutes = String(date.getMinutes()).padStart(2, '0');
    return `${day}/${month}/${year} às ${hours}:${minutes}`;
  } catch {
    return '-';
  }
}

export function formatShortDateTime(isoString?: string): string {
  if (!isoString) return '-';
  try {
    const date = new Date(isoString);
    if (isNaN(date.getTime())) return '-';
    const day = String(date.getDate()).padStart(2, '0');
    const month = String(date.getMonth() + 1).padStart(2, '0');
    const hours = String(date.getHours()).padStart(2, '0');
    const minutes = String(date.getMinutes()).padStart(2, '0');
    return `${day}/${month} ${hours}:${minutes}`;
  } catch {
    return '-';
  }
}

export function formatCurrency(value?: number): string {
  if (value === undefined || isNaN(value)) return 'R$ 0,00';
  return new Intl.NumberFormat('pt-BR', {
    style: 'currency',
    currency: 'BRL',
  }).format(value);
}
