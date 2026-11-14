import type {AdminConferenceData,AdminConferenceDocumentItem,ProcessTask} from '../types';

/** Estado do checklist: documento sem conferência continua pendente. */
export function documentReviewStatus(item:AdminConferenceDocumentItem,cartorioReturnConfirmed=false):'conforme'|'dispensado'|'pendente'{
 if(item.notApplicable)return item.dispenseReason?.trim()?'dispensado':'pendente';
 if(item.checked&&(item.id!=='doc-10'||cartorioReturnConfirmed))return 'conforme';
 return 'pendente';
}

/** Sinaliza revisão não salva ou incompleta, com base apenas no processo persistido.
 * Nunca interpreta campos financeiros ausentes como documento conferido.
 */
export function processReviewPending(task:Pick<ProcessTask,'adminCancellationData'|'category'>,defaultDocumentIds:readonly string[]):boolean{
 if(task.category==='Acordo Jurídico'&&!task.adminCancellationData?.conferenceData)return false;
 const review:AdminConferenceData|undefined=task.adminCancellationData?.conferenceData;
 if(!review)return true;
 const byId=new Map(review.documents?.map(item=>[item.id,item])||[]);
 if(defaultDocumentIds.some(id=>{
  const item=byId.get(id);
  return !item||documentReviewStatus(item,
   Boolean(task.adminCancellationData?.hadCartorioNotification&&task.adminCancellationData?.cartorioReturnDate&&task.adminCancellationData?.cartorioStatus&&task.adminCancellationData.cartorioStatus!=='Aguardando Cumprimento'))==='pendente';
 }))return true;
 return review.statusGeral!=='conforme';
}
