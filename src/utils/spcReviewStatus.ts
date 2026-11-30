import type {ProcessTask} from '../types';
/** Resultado informado na revisão salva, sem inferência a partir de bloqueios ou checkboxes. */
export function spcReviewStatusLabel(task:Pick<ProcessTask,'adminCancellationData'>):string{
 const status=task.adminCancellationData?.conferenceData?.clientIncludedInSpc;
 return status==='sim'?'Sim':status==='nao'?'Não':'Não informado';
}
