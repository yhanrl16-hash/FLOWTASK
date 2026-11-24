import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import type {AdminConferenceData,ProcessTask,PendingItem,DocumentItem} from '../src/types';
import {DEFAULT_CONFERENCE_DOCUMENTS,DEFAULT_CONFERENCE_RULES} from '../src/components/CancelamentoAdminTab';
import {
 RETIRED_DISTRATO_CHECKLIST_ID,INSPECTION_PHOTO_DOCUMENT_ID,
 INSPECTION_PHOTO_REQUIREMENT_ID,findRegisteredInspectionPhoto,
 inspectionPhotoReviewSatisfied,visibleConferenceDocuments,
} from '../src/utils/reviewInspectionEvidence';
import {
 getReviewRequirements,pendingsWithSavedReview,synchronizeReviewPendings,
 preserveSavedReviewPendingStateOnStageChange,resolveReviewPendingInConference,
} from '../src/utils/reviewPendings';
import {reviewRulesForDocument} from '../src/utils/reviewDocumentChecks';

const stamp='2026-11-23T14:00:00.000Z';
const document=(name:string,fileType='outro',notes=''):DocumentItem=>({
 id:'uploaded-'+name,name,fileType,size:'1 MB',uploadedAt:stamp,uploadedBy:'Operador',
 stageName:'Em Conferência',version:1,versionHistory:[],notes,
});
const photo=document('Foto da vistoria do imóvel.png');
const pdfPhoto=document('Foto de vistoria do terreno.pdf','pdf');
const imagePhoto=document('vistoria_lote.jpeg');
const unrelated=document('Relatório de vistoria.pdf','pdf');
const otherPhoto=document('Foto do contrato.jpg');
const task=(documents:DocumentItem[]=[],category:ProcessTask['category']='Distrato Unilateral')=>({
 id:'PR-TESTE',category,documents,currentStageId:'review',currentAssignee:'Conferente',
 pendings:[],customFields:{'CAMINHO DO PROCESSO':'/docs/teste'},comments:[],
 adminCancellationData:{hasInspectionPhoto:true,inspectionPhotoDate:'2026-11-21'},
} as unknown as ProcessTask);
assert.equal(findRegisteredInspectionPhoto(task()),undefined,'Data e indicador SIM não comprovam anexo');
assert.equal(findRegisteredInspectionPhoto(task([unrelated,otherPhoto])),undefined,
 'Laudo de vistoria e foto sem identificação da vistoria não comprovam upload correto');
assert.equal(findRegisteredInspectionPhoto(task([photo]))?.name,photo.name);
assert.equal(findRegisteredInspectionPhoto(task([pdfPhoto]))?.name,pdfPhoto.name);
assert.equal(findRegisteredInspectionPhoto(task([imagePhoto]))?.name,imagePhoto.name);

assert.equal(DEFAULT_CONFERENCE_DOCUMENTS.some(d=>d.id===RETIRED_DISTRATO_CHECKLIST_ID),false,
 'Checklist do distrato não faz mais parte da Revisão');
assert.equal(DEFAULT_CONFERENCE_DOCUMENTS.find(d=>d.id===INSPECTION_PHOTO_DOCUMENT_ID)?.checked,false);
assert.ok(DEFAULT_CONFERENCE_DOCUMENTS.findIndex(d=>d.id===INSPECTION_PHOTO_DOCUMENT_ID)<
 DEFAULT_CONFERENCE_DOCUMENTS.findIndex(d=>d.id==='doc-13'),'CAPYS continua por último');
assert.deepEqual(reviewRulesForDocument('doc-2',DEFAULT_CONFERENCE_RULES).map(r=>r.id),
 ['conf-7','conf-8','conf-10'],'Conferência das parcelas permanece ativa na Tela do Distrato');
const oldChecklist={id:'doc-1',name:'Checklist do processo de distrato.',checked:false};
const photoReview={id:INSPECTION_PHOTO_DOCUMENT_ID,name:'Foto da vistoria anexada ao sistema.',checked:true};
const conference:AdminConferenceData={
 documents:[oldChecklist,photoReview,{id:'doc-13',name:'CAPYS',checked:true}],
 rules:[],clientBlocks:[],hasClientBlockChecked:true,
 consultationResult:'Sem bloqueios impeditivos',
};
assert.deepEqual(visibleConferenceDocuments(conference.documents,'Distrato Unilateral').map(d=>d.id),
 [INSPECTION_PHOTO_DOCUMENT_ID,'doc-13']);
assert.deepEqual(visibleConferenceDocuments(conference.documents,'Distrato Bilateral').map(d=>d.id),
 ['doc-13'],'Não exigir foto de vistoria no distrato bilateral');

const withPhoto=task([photo]);
assert.equal(inspectionPhotoReviewSatisfied(withPhoto,photoReview),true);
assert.equal(inspectionPhotoReviewSatisfied(task(),photoReview),true);
const needsPhoto=getReviewRequirements(task(),conference);
assert.equal(needsPhoto.some(req=>req.id==='review-pending:doc:doc-1'),false,
 'Documento aposentado não pode gerar pendência');
assert.equal(needsPhoto.find(req=>req.id===INSPECTION_PHOTO_REQUIREMENT_ID)?.done,true);
assert.equal(getReviewRequirements(withPhoto,conference)
 .find(req=>req.id===INSPECTION_PHOTO_REQUIREMENT_ID)?.done,true);
assert.equal(getReviewRequirements(task([photo]),{
 ...conference,documents:[oldChecklist,{...photoReview,checked:false},{id:'doc-13',name:'CAPYS',checked:true}],
}).find(req=>req.id===INSPECTION_PHOTO_REQUIREMENT_ID)?.done,false,
 'Anexo identificado não comprova conferência sem confirmação do usuário');

const pending:PendingItem={id:'review-pending:doc:doc-1',status:'pendente',
 description:'Checklist antigo',assignee:'Conferente',createdAt:stamp,deadline:stamp};
const oldDone:PendingItem={...pending,status:'concluida',completedAt:stamp};
const simulated:ProcessTask={...task(),pendings:[pending],
 adminCancellationData:{...task().adminCancellationData,conferenceData:conference},
} as ProcessTask;
assert.equal(pendingsWithSavedReview(simulated).find(p=>p.id===pending.id)?.status,'cancelada',
 'A leitura não deve voltar a mostrar checklist como pendência ativa');
assert.equal(simulated.pendings[0].status,'pendente','Não regravar registro real durante a leitura');
assert.equal(synchronizeReviewPendings(simulated,conference,stamp).find(p=>p.id===pending.id)?.status,'cancelada',
 'Ao salvar Revisão antiga pendência de checklist vira cancelada sem duplicar');
assert.equal(preserveSavedReviewPendingStateOnStageChange(simulated)
 .pendings.find(p=>p.id===pending.id)?.status,'cancelada',
 'Avanço de etapa também desativa pendência de checklist aposentado');
assert.equal(synchronizeReviewPendings({...simulated,pendings:[oldDone]},conference,stamp)
 .find(p=>p.id===pending.id)?.completedAt,stamp,
 'Conclusão histórica não pode perder data original');

const uncheckedConference={...conference,documents:conference.documents.map(d=>d.id===INSPECTION_PHOTO_DOCUMENT_ID?{...d,checked:false}:d)};
const missingPhoto=synchronizeReviewPendings({...simulated,pendings:[]},uncheckedConference,stamp);
assert.equal(missingPhoto.find(p=>p.id===INSPECTION_PHOTO_REQUIREMENT_ID)?.status,'pendente');
const confirmedPhoto=synchronizeReviewPendings({...simulated,documents:[],pendings:missingPhoto},conference,stamp);
assert.equal(confirmedPhoto.find(p=>p.id===INSPECTION_PHOTO_REQUIREMENT_ID)?.status,'concluida');
const removedPhoto=synchronizeReviewPendings({...simulated,pendings:confirmedPhoto},conference,stamp);
assert.equal(removedPhoto.find(p=>p.id===INSPECTION_PHOTO_REQUIREMENT_ID)?.status,'concluida',
 'Conferência externa continua válida sem anexo local');
assert.equal(removedPhoto.find(p=>p.id===INSPECTION_PHOTO_REQUIREMENT_ID)?.completedAt,stamp);
const resolved=resolveReviewPendingInConference(uncheckedConference,INSPECTION_PHOTO_REQUIREMENT_ID);
assert.equal(resolved.documents.find(d=>d.id===INSPECTION_PHOTO_DOCUMENT_ID)?.checked,true);
assert.equal(getReviewRequirements(task(),resolved).find(r=>r.id===INSPECTION_PHOTO_REQUIREMENT_ID)?.done,true);
const uncheckedAgain={...uncheckedConference,reopenedPendingIds:[INSPECTION_PHOTO_REQUIREMENT_ID]};
assert.equal(synchronizeReviewPendings({...simulated,pendings:confirmedPhoto},uncheckedAgain,stamp).find(p=>p.id===INSPECTION_PHOTO_REQUIREMENT_ID)?.status,'pendente');

const oldSavedWithoutNewItem:AdminConferenceData={
 ...conference,documents:[oldChecklist,{id:'doc-13',name:'CAPYS',checked:true}],
};
assert.equal(getReviewRequirements(task(),oldSavedWithoutNewItem).some(req=>
 req.id===INSPECTION_PHOTO_REQUIREMENT_ID),false,
 'Não recriar pendências novas retroativamente sem que a Revisão seja salva');
assert.equal(getReviewRequirements(task([], 'Distrato Bilateral'),conference)
 .some(req=>req.id===INSPECTION_PHOTO_REQUIREMENT_ID),false);

const form=readFileSync('src/components/CancelamentoAdminTab.tsx','utf8');
const modal=readFileSync('src/components/ProcessDetailModal.tsx','utf8');
assert.doesNotMatch(form,/registeredInspectionPhoto|Selecionar anexo da foto da vistoria/);
assert.match(form,/Confirme após localizar e conferir a foto da vistoria no sistema de origem/);
assert.match(form,/doc\.id!==INSPECTION_PHOTO_DOCUMENT_ID&&\(/,
 'Não oferecer dispensa manual da foto obrigatória');
assert.doesNotMatch(modal,/Anexe uma foto da vistoria identificada/);
assert.equal(visibleConferenceDocuments(conference.documents,'Distrato Unilateral')[0].name,'Foto da vistoria conferida no sistema de origem.');
console.log('Revisão: conferência externa manual sem anexo e checklist legado descontinuado OK.');

const generic=document('IMG_20261124.jpg');
const selected={...photoReview,evidenceDocumentId:generic.id};
assert.equal(inspectionPhotoReviewSatisfied(task([generic]),selected),true);
assert.equal(inspectionPhotoReviewSatisfied(task([]),selected),true);
assert.equal(inspectionPhotoReviewSatisfied(task([generic]),{...selected,checked:false}),false);
assert.equal(getReviewRequirements(task([generic]),{...conference,documents:[selected]}).find(r=>r.id===INSPECTION_PHOTO_REQUIREMENT_ID)?.done,true);
