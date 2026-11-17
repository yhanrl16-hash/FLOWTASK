import type {ProcessTask} from '../types';
import {getReviewRequirements} from './reviewPendings';

/** Indicador da aba ADM: reflete dados administrativos já persistidos.
 * Não confundir dados administrativos com o checklist da Revisão. */
export function isAdministrativeCancellationComplete(
  task: Pick<ProcessTask,'category'|'adminCancellationData'>,
):boolean {
  const data=task.adminCancellationData;
  if(!data)return false;
  if(task.category==='Distrato Bilateral'){
    // O bilateral não exige a fotografia de vistoria. Exigir algum registro
    // administrativo efetivo para evitar concluir uma ficha ainda vazia.
    return Boolean(data.calculationDate||data.formalizationDate||
      data.cartorioSentDate||data.cartorioReturnDate||data.administrativeNotes?.trim());
  }
  // A etapa de vistoria exige data confirmada e fotografia dentro da validade
  // registrada; custos de R$ 0,00 e cartório não acionado são casos válidos.
  return Boolean(data.inspectionPhotoDate&&data.inspectionStatus==='valida'&&
    data.hasInspectionPhoto!==false);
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
