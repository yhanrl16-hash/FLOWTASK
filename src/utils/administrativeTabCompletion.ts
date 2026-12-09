import type {ProcessTask} from '../types';
import {getReviewRequirements} from './reviewPendings';

/** Indicador da aba ADM: reflete dados administrativos já persistidos.
 * Não confundir dados administrativos com o checklist da Revisão. */
export function administrativePendingPanel(task:Pick<ProcessTask,'category'|'adminCancellationData'>):'dados'|'vistoria'|null{
 const data=task.adminCancellationData;
 if(task.category==='Distrato Bilateral')return data&&(data.calculationDate||data.formalizationDate||data.cartorioSentDate||data.cartorioReturnDate||data.administrativeNotes?.trim())?null:'dados';
 return data?.inspectionPhotoDate&&data.inspectionStatus==='valida'&&data.hasInspectionPhoto!==false?null:'vistoria';
}
export function isAdministrativeCancellationComplete(task:Pick<ProcessTask,'category'|'adminCancellationData'>):boolean{
 return administrativePendingPanel(task)===null;
}

/** Indicador da aba Revisão: apenas conferência efetivamente salva e encerrada.
 * Os critérios são os mesmos das pendências do checklist, inclusive CAPYS e
 * bloqueios ainda ativos. Uma edição não salva não altera o indicador. */
export function isAdministrativeReviewComplete(
  task: Pick<ProcessTask,'category'|'adminCancellationData'>,
):boolean {
  const conference=task.adminCancellationData?.conferenceData;
  if(!conference||!['conforme','com_ressalvas'].includes(conference.statusGeral||''))return false;
  if(!conference.documents?.some(item=>item.id==='doc-13'))return false;
  const requirements=getReviewRequirements(task,conference);
  return requirements.length>0&&requirements.every(item=>item.done||item.waived);
}
