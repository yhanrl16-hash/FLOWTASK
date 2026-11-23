import type {AdminConferenceDocumentItem,DocumentItem,ProcessTask} from '../types';

/** Item de checklist documental aposentado: não deve mais ser obrigatório. */
export const RETIRED_DISTRATO_CHECKLIST_ID='doc-1';
/** Novo controle: exige foto registrada entre os documentos reais do processo. */
export const INSPECTION_PHOTO_DOCUMENT_ID='doc-14';
export const INSPECTION_PHOTO_REQUIREMENT_ID='review-pending:doc:'+INSPECTION_PHOTO_DOCUMENT_ID;

export const INSPECTION_PHOTO_REVIEW_DOCUMENT:AdminConferenceDocumentItem={
 id:INSPECTION_PHOTO_DOCUMENT_ID,
 name:'Foto da vistoria anexada ao sistema.',
 checked:false,
};

const normalized=(value:string)=>value.normalize('NFD')
 .replace(/[\u0300-\u036f]/g,'').toLocaleLowerCase('pt-BR');

/** Confirma apenas o registro de documento, não o conteúdo do arquivo.
 * A marcação "possui foto" e a data da vistoria NÃO comprovam upload.
 */
export function findRegisteredInspectionPhoto(
 task:Pick<ProcessTask,'documents'>,
):DocumentItem|undefined{
 return (task.documents||[]).find(document=>{
  if(!document||!document.id||!document.name)return false;
  const name=normalized(document.name);
  const details=normalized([document.name,document.notes||''].join(' '));
  const isVistoria=/\bvistoria\b/.test(details);
  const explicitPhoto=/\b(foto|fotos|fotografia|fotografias|imagem|imagens|photo|photos)\b/.test(details);
  const photoFile=/\.(jpe?g|png|webp|heic|heif|avif|gif)(?:$|[?#])/i.test(name)||
   /^image\//i.test(document.fileType||'');
  return isVistoria&&(explicitPhoto||photoFile);
 });
}

/** Compatibilidade com processos antigos: preservar o doc-1 em memória para
 * auditoria, mas nunca voltar a exibi-lo ou cobrá-lo como requisito.
 * Um bilateral continua sem obrigatoriedade de foto de vistoria.
 */
export function visibleConferenceDocuments(
 documents:readonly AdminConferenceDocumentItem[],
 category:ProcessTask['category'],
):AdminConferenceDocumentItem[]{
 const relevant=documents.filter(doc=>doc.id!==RETIRED_DISTRATO_CHECKLIST_ID&&
  (category!=='Distrato Bilateral'||doc.id!==INSPECTION_PHOTO_DOCUMENT_ID));
 if(category==='Distrato Bilateral'||relevant.some(doc=>doc.id===INSPECTION_PHOTO_DOCUMENT_ID))return relevant.slice();
 const capys=relevant.findIndex(doc=>doc.id==='doc-13');
 const result=relevant.slice();
 result.splice(capys<0?result.length:capys,0,{...INSPECTION_PHOTO_REVIEW_DOCUMENT});
 return result;
}

export function inspectionPhotoReviewSatisfied(
 task:Pick<ProcessTask,'documents'>,
 doc:AdminConferenceDocumentItem,
):boolean{
 return doc.checked&&!doc.notApplicable&&Boolean(findRegisteredInspectionPhoto(task));
}
