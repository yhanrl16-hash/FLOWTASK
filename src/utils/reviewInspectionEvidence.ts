import {bilateralVisibleDocuments} from './bilateralReviewChecklist';
import type {AdminConferenceDocumentItem,DocumentItem,ProcessTask} from '../types';

/** Item de checklist documental aposentado: não deve mais ser obrigatório. */
export const RETIRED_DISTRATO_CHECKLIST_ID='doc-1';
/** Confirmação manual da foto no sistema de origem, sem upload obrigatório. */
export const INSPECTION_PHOTO_DOCUMENT_ID='doc-14';
export const INSPECTION_PHOTO_REQUIREMENT_ID='review-pending:doc:'+INSPECTION_PHOTO_DOCUMENT_ID;

export const INSPECTION_PHOTO_REVIEW_DOCUMENT:AdminConferenceDocumentItem={
 id:INSPECTION_PHOTO_DOCUMENT_ID,
 name:'Foto da vistoria conferida no sistema de origem.',
 checked:false,
};

const normalized=(value:string)=>value.normalize('NFD')
 .replace(/[\u0300-\u036f]/g,'').toLocaleLowerCase('pt-BR');

/** Confirma apenas o registro de documento, não o conteúdo do arquivo.
 * A marcação "possui foto" e a data da vistoria NÃO comprovam upload.
 */
export function findRegisteredInspectionPhoto(
 task:Pick<ProcessTask,'documents'>,
 evidenceDocumentId?:string,
):DocumentItem|undefined{
 if(evidenceDocumentId)return (task.documents||[]).find(d=>d.id===evidenceDocumentId&&Boolean(d.name));
 return (task.documents||[]).find(document=>{
  if(!document||!document.id||!document.name)return false;
  const name=normalized(document.name);
  // Nomes de arquivos usam _ e - como separadores: VISTORIA_LOTE.jpeg
  // também é uma foto da vistoria, sem aceitar laudo PDF genérico.
  const details=normalized([document.name,document.notes||''].join(' ')).replace(/[._-]+/g,' ');
  const isVistoria=/\bvistoria\b/.test(details);
  const explicitPhoto=/\b(foto|fotos|fotografia|fotografias|imagem|imagens|photo|photos)\b/.test(details);
  const photoFile=/\.(jpe?g|png|webp|heic|heif|avif|gif)(?:$|[?#])/i.test(name)||
   /^image\//i.test(document.fileType||'');
  return isVistoria&&(explicitPhoto||photoFile);
 });
}

/** Exibir apenas itens ativos, sem eliminar os dados antigos armazenados.
 * A inicialização do formulário (não este leitor de dados persistidos) insere
 * doc-14 nos processos legados para evitar gerar pendências retroativas.
 * Bilateral continua dispensado da exigência de foto.
 */
export function visibleConferenceDocuments(
 documents:readonly AdminConferenceDocumentItem[],
 category:ProcessTask['category'],
):AdminConferenceDocumentItem[]{
 return bilateralVisibleDocuments(documents,category).filter(doc=>doc.id!==RETIRED_DISTRATO_CHECKLIST_ID&&
  (category!=='Distrato Bilateral'||doc.id!==INSPECTION_PHOTO_DOCUMENT_ID))
  .map(doc=>doc.id===INSPECTION_PHOTO_DOCUMENT_ID?{...doc,name:INSPECTION_PHOTO_REVIEW_DOCUMENT.name}:doc);
}

export const IMPROVEMENT_AUTHORIZATION_DOCUMENT_ID='doc-6';
export const IMPROVEMENT_APPRAISAL_DOCUMENT_ID='doc-5';

export function reviewDocumentApplies(task:Pick<ProcessTask,'adminCancellationData'>,documentId:string):boolean{
 const data=task.adminCancellationData;
 if(documentId===IMPROVEMENT_APPRAISAL_DOCUMENT_ID)return data?.hasImprovements===true;
 return documentId!==IMPROVEMENT_AUTHORIZATION_DOCUMENT_ID||Boolean(data?.hasImprovements??data?.hasConstruction);
}

export function inspectionPhotoReviewSatisfied(
 _task:Pick<ProcessTask,'documents'>,
 doc:AdminConferenceDocumentItem,
):boolean{
 return Boolean(doc.checked&&!doc.notApplicable);
}
