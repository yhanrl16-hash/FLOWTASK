import type {ProcessTask,Stage} from '../types';
import {getReviewRequirements} from './reviewPendings';
import {inspectionDeadlineApplies} from './processCompletion';
import {validateInspectionPhotoDate} from './processCalculations';
type AdministrativeStatusTask=Pick<ProcessTask,'category'|'adminCancellationData'> & Partial<Pick<ProcessTask,'currentStageId'|'completionRegistration'|'approvals'|'approvalEffectiveRegistration'|'isArchived'>>;

/** Indicador da aba ADM: reflete dados administrativos já persistidos.
 * Não confundir dados administrativos com o checklist da Revisão. */
export function administrativePendingPanel(task:AdministrativeStatusTask,stages:Stage[]=[],now:Date=new Date()):'dados'|'vistoria'|null{
 const data=task.adminCancellationData;
 // Acordo jurídico não exige data/foto de vistoria para completar o ADM.
 if(task.category==='Acordo Jurídico')return data?null:'dados';
 if(task.category==='Distrato Bilateral')return data&&(data.calculationDate||data.formalizationDate||data.cartorioSentDate||data.cartorioReturnDate||data.administrativeNotes?.trim())?null:'dados';
 const date=data?.inspectionPhotoDate;
 if(!date||!/^\d{4}-\d{2}-\d{2}$/.test(date)||!Number.isFinite(Date.parse(date))||new Date(date).toISOString().slice(0,10)!==date||Date.parse(date)>now.getTime()||data.hasInspectionPhoto===false)return 'vistoria';
 // A validade histórica não deve reabrir uma pendência após aprovação ou conclusão.
 const deadlineApplies=inspectionDeadlineApplies({...task,currentStageId:task.currentStageId||''},stages);
 return !deadlineApplies||(task.currentStageId? !validateInspectionPhotoDate(date,now).isExpired:data.inspectionStatus==='valida')?null:'vistoria';
}
export function isAdministrativeCancellationComplete(task:AdministrativeStatusTask,stages:Stage[]=[],now:Date=new Date()):boolean{
 return administrativePendingPanel(task,stages,now)===null;
}

/** Indicador da aba Revisão: apenas conferência efetivamente salva e encerrada.
 * Os critérios são os mesmos das pendências do checklist, inclusive CAPYS e
 * bloqueios ainda ativos. Uma edição não salva não altera o indicador. */
export function isAdministrativeReviewComplete(
  task: Pick<ProcessTask,'category'|'adminCancellationData'>&Partial<Pick<ProcessTask,'enterprise'|'loteamento'>>,
):boolean {
  const conference=task.adminCancellationData?.conferenceData;
  if(!conference||!['conforme','com_ressalvas'].includes(conference.statusGeral||''))return false;
  if(!conference.documents?.some(item=>item.id==='doc-13'))return false;
  const requirements=getReviewRequirements(task,conference);
  return requirements.length>0&&requirements.every(item=>item.done||item.waived);
}
