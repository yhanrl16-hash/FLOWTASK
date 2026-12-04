import {judicialDocumentApplies,judicialVisibleDocuments,mergeJudicialDocuments} from './judicialReviewChecklist';
import {distratoCostsSync} from './canonicalDistratoAllocation';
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
 if(category==='Acordo Jurídico')return judicialVisibleDocuments(documents);
 const visible=bilateralVisibleDocuments(documents,category).filter(doc=>doc.id!==RETIRED_DISTRATO_CHECKLIST_ID&&
  (category!=='Distrato Bilateral'||doc.id!==INSPECTION_PHOTO_DOCUMENT_ID))
  .map(doc=>doc.id===INSPECTION_PHOTO_DOCUMENT_ID?{...doc,name:INSPECTION_PHOTO_REVIEW_DOCUMENT.name}:doc);
 if(category!=='Distrato Unilateral')return visible;
 return visible.sort((a,b)=>(unilateralDocumentPosition.get(a.id)??Infinity)-(unilateralDocumentPosition.get(b.id)??Infinity));
}

export const ADMIN_AR_DOCUMENT_ID='doc-9';
export const ADMIN_COST_FORM_DOCUMENT_ID='doc-admin-cost-form';
export const ADMIN_COST_FORM_DOCUMENT:AdminConferenceDocumentItem={
 id:ADMIN_COST_FORM_DOCUMENT_ID,name:'Formulário de Custas.',checked:false,
 applicableCondition:'Obrigatório quando houver custas informadas em aberto.',
};
const newUnilateralDocuments:AdminConferenceDocumentItem[]=[
 {id:'doc-admin-iptu-calculation',name:'Cálculo de IPTU.',checked:false},
 {id:'doc-admin-inspection',name:'Vistoria do imóvel.',checked:false},
 {id:'doc-admin-inspection-sign',name:'Placa de vistoria — conferir frente e verso.',checked:false},
];
const unilateralDocumentPosition=new Map([
 'doc-2',ADMIN_COST_FORM_DOCUMENT_ID,'doc-3','doc-4','doc-11','doc-admin-iptu-calculation',
 'doc-7','doc-8','doc-10','doc-admin-inspection','doc-admin-inspection-sign',
 INSPECTION_PHOTO_DOCUMENT_ID,'doc-12','doc-5','doc-6','doc-13',
].map((id,index)=>[id,index]));

type ReviewDocumentSource=Pick<ProcessTask,'adminCancellationData'>&Partial<Pick<ProcessTask,'category'|'distratoData'>>;
export function adminCostFormApplies(task:ReviewDocumentSource):boolean{
 if(task.category!=='Distrato Unilateral')return false;
 const costs=distratoCostsSync(task,task.distratoData);
 return costs.amount>0||(costs.calculated??0)>0;
}
export function mergeAdminReviewDocuments(documents:AdminConferenceDocumentItem[],task:ReviewDocumentSource):AdminConferenceDocumentItem[]{
 if(task.category==='Acordo Jurídico')return mergeJudicialDocuments(documents);
 if(task.category!=='Distrato Unilateral')return documents;
 const expected=adminCostFormApplies(task)?[ADMIN_COST_FORM_DOCUMENT,...newUnilateralDocuments]:newUnilateralDocuments;
 const existing=new Set(documents.map(doc=>doc.id));
 const missing=expected.filter(doc=>!existing.has(doc.id));
 return missing.length?[...documents,...missing.map(doc=>({...doc}))]:documents;
}
export const IMPROVEMENT_AUTHORIZATION_DOCUMENT_ID='doc-6';
export const IMPROVEMENT_APPRAISAL_DOCUMENT_ID='doc-5';

export function reviewDocumentApplies(task:ReviewDocumentSource,documentId:string):boolean{
 if(task.category==='Acordo Jurídico')return judicialDocumentApplies(documentId);
 if(documentId===ADMIN_AR_DOCUMENT_ID&&task.category==='Distrato Unilateral')return false;
 if(documentId===ADMIN_COST_FORM_DOCUMENT_ID)return adminCostFormApplies(task);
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
