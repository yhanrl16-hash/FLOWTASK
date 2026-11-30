import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {DEFAULT_CONFERENCE_DOCUMENTS,DEFAULT_CONFERENCE_RULES} from '../src/components/CancelamentoAdminTab';
import {
  activeReviewRules,isAraguainaReviewProcess,RECENT_SALE_RECEIPTS_RULE,EXTRAJUDICIAL_PROPERTY_RULE,IPTU_PROPERTY_RULE,REVIEW_RULE_IDS_BY_DOCUMENT,reviewRulesForDocument,reviewAssignmentOfRightsAlert,
  toggleReviewDocumentWaiver,toggleReviewRuleWaiver,
} from '../src/utils/reviewDocumentChecks';
import type {ProcessTask,AdminConferenceData} from '../src/types';
import {getReviewRequirements,synchronizeReviewPendings} from '../src/utils/reviewPendings';

const docs=DEFAULT_CONFERENCE_DOCUMENTS.filter(item=>item.id!=='doc-13');
const rules=DEFAULT_CONFERENCE_RULES;
const legacy=[{...RECENT_SALE_RECEIPTS_RULE,id:'conf-10',checked:true}];
const refreshed=activeReviewRules(legacy);
assert.deepEqual(reviewRulesForDocument('doc-4',refreshed).map(rule=>rule.id),[RECENT_SALE_RECEIPTS_RULE.id]);
assert.equal(refreshed[0].checked,false,'A conferência antiga não confirma recebimentos recentes');
assert.equal(activeReviewRules([{...refreshed[0],checked:true}])[0].checked,true);
assert.deepEqual(reviewRulesForDocument('doc-14',rules).map(rule=>rule.id),['conf-3']);
assert.equal(reviewRulesForDocument('doc-5',rules).length,0);
assert.equal(isAraguainaReviewProcess({enterprise:'A5'}),true);
assert.equal(isAraguainaReviewProcess({enterprise:'PG2'}),false);
assert.equal(isAraguainaReviewProcess({enterprise:'A5',loteamento:'CAMPO BELLO LUZIMANGUES'}),false);
const assigned=docs.flatMap(doc=>reviewRulesForDocument(doc.id,rules).map(rule=>rule.id));
assert.equal(docs.length,12,'Mantém documentos em duas colunas e CAPYS ao final');
assert.equal(assigned.length,rules.length,'Todos os critérios continuam incorporados aos documentos');
assert.deepEqual([...new Set(assigned)].sort(),rules.map(rule=>rule.id).sort(),
  'Cada critério aparece em um único documento, sem duplicação');
assert.ok(!REVIEW_RULE_IDS_BY_DOCUMENT['doc-13'],'CAPYS permanece na última etapa');
assert.deepEqual(reviewRulesForDocument('doc-2',rules).map(rule=>rule.id),['conf-7','conf-8'],
 'A Tela do Distrato mantém os critérios de gravação e rubricas');
assert.deepEqual(reviewRulesForDocument('doc-3',rules).map(rule=>rule.id),['conf-1','conf-9']);
assert.equal(reviewRulesForDocument('doc-6',rules).length,0);
assert.deepEqual(reviewRulesForDocument('doc-7',rules).map(rule=>rule.id),['conf-4']);
assert.deepEqual(reviewRulesForDocument('doc-10',rules).map(rule=>rule.id),['conf-5',EXTRAJUDICIAL_PROPERTY_RULE.id]);
assert.equal(refreshed.find(rule=>rule.id===EXTRAJUDICIAL_PROPERTY_RULE.id)?.checked,false);
assert.equal(activeReviewRules([...legacy,{...EXTRAJUDICIAL_PROPERTY_RULE,checked:true}]).find(rule=>rule.id===EXTRAJUDICIAL_PROPERTY_RULE.id)?.checked,true);
assert.equal(activeReviewRules(activeReviewRules(legacy)).filter(rule=>rule.id===EXTRAJUDICIAL_PROPERTY_RULE.id).length,1);
assert.equal(reviewRulesForDocument('doc-5',rules.filter(rule=>rule.ruleCategory!=='vistoria')).length,0);

const source=readFileSync('src/components/CancelamentoAdminTab.tsx','utf8');
const from=source.indexOf('{regularConferenceDocs.map(doc => {');
const end=source.indexOf('{/* OK 2. VERIFICAÇÃO DE BLOQUEIOS DO CLIENTE */}',from);
assert.ok(from>=0&&end>from,'Conferências continuam em cada cartão de documento');
const section=source.slice(from,end);
assert.match(source,/grid grid-cols-1 md:grid-cols-2 gap-3/,'Documentos distribuídos em duas colunas');
assert.match(section,/const relatedRules=reviewRulesForDocument\(doc.id,conferenceRules\)/);
assert.match(section,/Itens a conferir neste documento/);
assert.match(section,/relatedRules.map\(rule=>\{/);
assert.match(section,/checked=\{Boolean\(rule.checked\)\}/);
assert.match(section,/onChange=\{\(\)=>handleToggleRule\(rule.id\)\}/);
assert.match(section,/onClick=\{\(\)=>handleToggleRuleNotApplicable\(rule.id\)\}/);
assert.match(section,/onClick=\{\(\)=>handleToggleDocNotApplicable\(doc.id\)\}/);
assert.match(section,/disabled=\{!canEdit \|\| Boolean\(rule.notApplicable\)\}/,
  'Dispensar documento não bloqueia indevidamente os critérios filhos');
assert.ok(section.includes('Dispensar item')&&section.includes('Reativar item'));
assert.ok(section.includes('Dispensar documento')&&section.includes('Reativar documento'));
assert.ok(section.includes('rule.description'),'Conferências mantêm descrições na ficha');
assert.ok(section.includes('Reabrir pendência desta conferência'));
assert.doesNotMatch(source,/2\. CONFERÊNCIAS DO PROCESSO/,'A seção separada deve desaparecer');
assert.match(source,/2\. VERIFICAÇÃO DE BLOQUEIOS DO CLIENTE/);
assert.match(source,/3\. CAPYS — Comentário Oficial e Conferência Final/);

const originalDocs=docs.map(item=>({...item,checked:item.id==='doc-3'}));
const waivedDoc=toggleReviewDocumentWaiver(originalDocs,'doc-3');
assert.equal(waivedDoc.find(item=>item.id==='doc-3')?.notApplicable,true);
assert.equal(waivedDoc.find(item=>item.id==='doc-3')?.checked,false);
assert.equal(waivedDoc.find(item=>item.id==='doc-2'),originalDocs.find(item=>item.id==='doc-2'),
  'Outros documentos preservados por identidade');
assert.equal(originalDocs.find(item=>item.id==='doc-3')?.notApplicable,undefined);
const restoredDoc=toggleReviewDocumentWaiver(waivedDoc,'doc-3');
assert.equal(restoredDoc.find(item=>item.id==='doc-3')?.notApplicable,false);

const originalRules=rules.map(item=>({...item,checked:item.id==='conf-9'}));
const waivedRule=toggleReviewRuleWaiver(originalRules,'conf-9');
assert.equal(waivedRule.find(item=>item.id==='conf-9')?.notApplicable,true);
assert.equal(waivedRule.find(item=>item.id==='conf-9')?.checked,false);
assert.equal(waivedRule.find(item=>item.id==='conf-1'),originalRules.find(item=>item.id==='conf-1'),
  'Dispensa isolada não interfere em outros checkboxes');
assert.equal(originalRules.find(item=>item.id==='conf-9')?.notApplicable,undefined);
assert.equal(toggleReviewRuleWaiver(waivedRule,'conf-9')
  .find(item=>item.id==='conf-9')?.notApplicable,false);
const conference={
 documents:waivedDoc,rules:waivedRule,
 clientBlocks:[],hasClientBlockChecked:true,consultationResult:'Sem bloqueios impeditivos',
} as AdminConferenceData;
const task={id:'t-review',category:'Distrato Unilateral',
 currentStageId:'review',currentAssignee:'Revisor',adminCancellationData:{conferenceData:conference},pendings:[],
} as unknown as ProcessTask;
const requirements=getReviewRequirements(task,conference);
assert.equal(requirements.find(item=>item.id==='review-pending:doc:doc-3')?.waived,true);
assert.equal(requirements.find(item=>item.id==='review-pending:rule:conf-9')?.waived,true);
assert.equal(requirements.find(item=>item.id==='review-pending:doc:doc-2')?.waived,false);
assert.equal(requirements.find(item=>item.id==='review-pending:rule:conf-1')?.waived,false);
const synced=synchronizeReviewPendings(task,conference,'2026-11-17T20:00:00.000Z');
assert.ok(!synced.some(item=>item.status==='pendente'&&item.id==='review-pending:doc:doc-3'));
assert.ok(!synced.some(item=>item.status==='pendente'&&item.id==='review-pending:rule:conf-9'));
assert.ok(synced.some(item=>item.status==='pendente'&&item.id==='review-pending:doc:doc-2'));
console.log('Revisão: dispensas por checkbox, sem efeito em outros documentos e sem bloco redundante OK.');

assert.match(reviewAssignmentOfRightsAlert('conf-1',150)??'',/venda anterior/);
assert.match(reviewAssignmentOfRightsAlert('conf-1',150)??'',/titular atual no UAU/);
for(const amount of [0,-1,undefined,null,NaN,Infinity])assert.equal(reviewAssignmentOfRightsAlert('conf-1',amount),null);
assert.equal(reviewAssignmentOfRightsAlert('conf-9',150),null);
assert.ok(section.includes('reviewAssignmentOfRightsAlert(rule.id,task.distratoData?.assignmentOfRightsAmount)'));

const propertyId='review-pending:rule:'+EXTRAJUDICIAL_PROPERTY_RULE.id;
const oldConference={...conference,rules:conference.rules.filter(rule=>rule.id!==EXTRAJUDICIAL_PROPERTY_RULE.id)};
assert.ok(!getReviewRequirements(task,oldConference).some(r=>r.id===propertyId),'Sem pendência retroativa antes de salvar Revisão');
const newlySaved={...oldConference,rules:activeReviewRules(oldConference.rules)};
const stamp='2026-11-27T14:00:00Z';
const pending=synchronizeReviewPendings(task,newlySaved,stamp);
assert.equal(pending.find(p=>p.id===propertyId)?.status,'pendente');
const verified={...newlySaved,rules:newlySaved.rules.map(rule=>rule.id===EXTRAJUDICIAL_PROPERTY_RULE.id?{...rule,checked:true}:rule)};
assert.equal(synchronizeReviewPendings({...task,pendings:pending},verified,stamp).find(p=>p.id===propertyId)?.status,'concluida');
const waived={...newlySaved,rules:toggleReviewRuleWaiver(newlySaved.rules,EXTRAJUDICIAL_PROPERTY_RULE.id)};
assert.equal(synchronizeReviewPendings({...task,pendings:pending},waived,stamp).find(p=>p.id===propertyId)?.status,'cancelada');
assert.match(section,/Dados cadastrados para comparação: Obra:/);
assert.match(section,/task\.quadra\?\.trim\(\)/);
assert.match(section,/task\.lote\?\.trim\(\)/);

const iptuPropertyId='review-pending:rule:'+IPTU_PROPERTY_RULE.id;
assert.deepEqual(reviewRulesForDocument('doc-11',rules).map(rule=>rule.id),['conf-6',IPTU_PROPERTY_RULE.id]);
assert.equal(activeReviewRules([]).find(rule=>rule.id===IPTU_PROPERTY_RULE.id)?.checked,false);
assert.equal(activeReviewRules(activeReviewRules([])).filter(rule=>rule.id===IPTU_PROPERTY_RULE.id).length,1);
assert.equal(activeReviewRules([{...IPTU_PROPERTY_RULE,checked:true}]).find(rule=>rule.id===IPTU_PROPERTY_RULE.id)?.checked,true);
const oldIptuConference={...conference,rules:conference.rules.filter(rule=>rule.id!==IPTU_PROPERTY_RULE.id)};
assert.ok(!getReviewRequirements(task,oldIptuConference).some(rule=>rule.id===iptuPropertyId));
const newIptuConference={...oldIptuConference,rules:activeReviewRules(oldIptuConference.rules)};
const iptuPendings=synchronizeReviewPendings(task,newIptuConference,stamp);
assert.equal(iptuPendings.find(p=>p.id===iptuPropertyId)?.status,'pendente');
const checkedIptu={...newIptuConference,rules:newIptuConference.rules.map(rule=>rule.id===IPTU_PROPERTY_RULE.id?{...rule,checked:true}:rule)};
assert.equal(synchronizeReviewPendings({...task,pendings:iptuPendings},checkedIptu,stamp).find(p=>p.id===iptuPropertyId)?.status,'concluida');
const waivedIptu={...newIptuConference,rules:toggleReviewRuleWaiver(newIptuConference.rules,IPTU_PROPERTY_RULE.id)};
assert.equal(synchronizeReviewPendings({...task,pendings:iptuPendings},waivedIptu,stamp).find(p=>p.id===iptuPropertyId)?.status,'cancelada');
assert.ok(section.includes('rule.id===IPTU_PROPERTY_RULE.id'));
