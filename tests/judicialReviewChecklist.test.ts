import assert from 'node:assert/strict';
import type {AdminConferenceData,ProcessTask} from '../src/types';
import {judicialVisibleDocuments,mergeJudicialDocuments,isObsoleteJudicialReviewPending,officialCommentDestination} from '../src/utils/judicialReviewChecklist';
import {getReviewRequirements,synchronizeReviewPendings} from '../src/utils/reviewPendings';
const saved=[{id:'doc-2',name:'Tela antiga',checked:true},{id:'doc-14',name:'Foto da vistoria',checked:true},{id:'doc-7',name:'Notificação',checked:false}];
const docs=mergeJudicialDocuments(saved);
assert.ok(docs.some(d=>d.id==='doc-14'&&d.checked));
const visible=judicialVisibleDocuments(docs);
assert.deepEqual(visible.slice(0,6).map(d=>d.name),['Termo de Acordo Judicial','Tela de Distrato','Tela de Aditivo','Extrato de Pagamento (SPE e Comissão)','Extrato de Débitos (IPTU Retido)','Extrato de Débitos ou CND']);
assert.equal(visible.length,7);
assert.equal(visible[1].checked,true);
assert.equal(visible[0].checked,false);
assert.equal(visible[6].id,'doc-13');
const requirements=getReviewRequirements({category:'Acordo Jurídico'} as ProcessTask,{documents:docs,rules:[],clientBlocks:[]} as AdminConferenceData);
assert.equal(requirements.filter(r=>r.id.startsWith('review-pending:doc:')).length,7);
assert.ok(!requirements.some(r=>r.id==='review-pending:doc:doc-14'));
assert.ok(isObsoleteJudicialReviewPending('review-pending:doc:doc-7','Acordo Jurídico'));
assert.ok(!isObsoleteJudicialReviewPending('review-pending:doc:doc-7','Distrato Unilateral'));
console.log('Checklist jurídico exclusivo, ordem e preservação histórica.');

const blockConference={documents:visible.map(doc=>({...doc,checked:true})),rules:[],clientBlocks:[{code:'11',label:'Bloqueio teste',checked:false,status:'bloqueado'}],hasClientBlockChecked:false,consultationResult:'',statusGeral:'conforme'} as AdminConferenceData;
const judicialTask={category:'Acordo Jurídico',pendings:[{id:'review-pending:block:11',description:'Revisão — Bloqueio',status:'pendente'},{id:'review-pending:consultation:client-blocks',description:'Consulta',status:'pendente'}]} as ProcessTask;
const judicialRequirements=getReviewRequirements(judicialTask,blockConference);
assert.ok(judicialRequirements.every(r=>r.done||r.waived));
assert.ok(judicialRequirements.every(r=>!r.id.startsWith('review-pending:block:')&&!r.id.startsWith('review-pending:consultation:')));
assert.ok(synchronizeReviewPendings(judicialTask,blockConference).every(p=>p.status==='cancelada'));
for(const category of ['Distrato Unilateral','Distrato Bilateral'] as const){
 const adminRequirements=getReviewRequirements({...judicialTask,category},blockConference);
 assert.ok(adminRequirements.some(r=>r.id==='review-pending:block:11'&&!r.done));
 assert.ok(adminRequirements.some(r=>r.id==='review-pending:consultation:client-blocks'&&!r.done));
}

assert.equal(officialCommentDestination('Acordo Jurídico'),'venda — categoria Cancelamento');
assert.equal(officialCommentDestination('Distrato Unilateral'),'CAPYS');
assert.equal(officialCommentDestination('Distrato Bilateral'),'CAPYS');
assert.ok(visible[6].name.includes('categoria Cancelamento'));
assert.ok(judicialVisibleDocuments([{id:'doc-13',name:'Comentário do CAPYS',checked:true}]).at(-1)?.checked);
assert.ok(getReviewRequirements(judicialTask,blockConference).find(r=>r.id==='review-pending:doc:doc-13')?.description.includes('categoria Cancelamento'));
