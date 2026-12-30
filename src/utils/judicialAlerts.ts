import type {ProcessTask, Stage} from '../types';
import {effectiveApprovalTime} from './approvalEffectiveTime';
import {processPaymentSources} from './processPaymentSources';
import {validPaymentDay, validPaymentReference, paymentCalendarDay} from './paymentDataValidation';
import {resolvePaymentAllocations} from './paymentAllocations';
import {hasActualArchiveRecord} from './myPendingTasks';
import {isTaskClosed} from './sla';
import {INITIAL_STAGES} from '../data/mockData';

export function pendingJudicial(task: ProcessTask | undefined, stages: Stage[] = INITIAL_STAGES, now = new Date()) {
  if (!task || task.category !== 'Acordo Jurídico' || hasActualArchiveRecord(task) || task.completionRegistration?.stageId === task.currentStageId) return [];
  const kind = task.agreementData?.agreementReferenceType?.trim().toUpperCase();
  if (kind && kind !== 'ACORDO JUDICIAL') return [];
  const stage = stages.find(s => s.id === task.currentStageId);
  if (!stage || isTaskClosed(stage.id,stages) || /^cancelad[oa]s?$/i.test(stage.name.trim())) return [];
  const entries = task.paymentEntries || [];
  const rows = processPaymentSources(task);
  const allocation = resolvePaymentAllocations(task).provisioned;
  const approved = Boolean(effectiveApprovalTime(task, stages, now));
  const today = Date.parse(paymentCalendarDay(now));
  return rows.flatMap(row => {
    if (!row.parcel.startsWith('1/')) return [];
    const linked = entries.filter(e => e.sourceId === row.id);
    // Uma referência antiga sem vínculo só identifica uma parcela sem ambiguidade.
    const legacy = !linked.length && (rows.length === 1 || (allocation?.paymentDate === row.dueDate &&
      rows.filter(r => r.dueDate === row.dueDate).length === 1));
    if (legacy && validPaymentReference(allocation?.paymentProcessNumber)) return [];
    if (!linked.length && task.payment?.status === 'pago' &&
        (rows.length === 1 || (task.payment.dueDate === row.dueDate && rows.filter(r=>r.dueDate===row.dueDate).length===1))) return [];
    const matches = linked.length ? linked : entries.filter(e => !e.sourceId &&
      (rows.length === 1 || (e.parcel === row.parcel && e.purpose === row.purpose)));
    if (matches.some(e => e.status !== 'cancelado' && (e.status === 'pago' || validPaymentReference(e.processNumber)))) return [];
    const active = matches.find(e => e.status === 'programado');
    if (matches.length && !active) return [];
    const date = active?.plannedDate || (legacy && allocation?.paymentDate) || row.dueDate;
    if (!validPaymentDay(date)) return [];
    const days = (Date.parse(date) - today) / 86400000;
    return [{...row, date, days, approved, stage:stage.name}];
  });
}
export {paymentCalendarDay};
