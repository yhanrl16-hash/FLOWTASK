import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {spcReviewStatusLabel} from '../src/utils/spcReviewStatus';
import {normalizeReviewReopenMarkers,getReviewRequirements} from '../src/utils/reviewPendings';
import type {ProcessTask,AdminConferenceData} from '../src/types';
const conference:AdminConferenceData={documents:[],rules:[{id:'conf-9',title:'SPC',description:'Consulta',checked:false}],clientBlocks:[],hasClientBlockChecked:false,consultationResult:''};
const task={category:'Distrato Unilateral',adminCancellationData:{conferenceData:conference}} as ProcessTask;
assert.equal(spcReviewStatusLabel(task),'Não informado');
for(const [status,label] of [['sim','Sim'],['nao','Não'],['','Não informado']] as const){
 const saved={...conference,clientIncludedInSpc:status};
 const updated={...task,adminCancellationData:{...task.adminCancellationData!,conferenceData:saved}};
 assert.equal(spcReviewStatusLabel(updated),label);
 assert.equal(normalizeReviewReopenMarkers(updated,saved).clientIncludedInSpc,status);
 assert.equal(getReviewRequirements(updated,saved).find(r=>r.id==='review-pending:rule:conf-9')?.done,false);
}
assert.equal(spcReviewStatusLabel({adminCancellationData:undefined}),'Não informado');
const view=readFileSync('src/components/CancelamentoAdminTab.tsx','utf8');
assert.ok(view.includes("rule.id==='conf-9'&&<fieldset"));
assert.ok(view.includes("initial.conferenceData?.clientIncludedInSpc??''"));
assert.ok(view.includes('      clientIncludedInSpc,'));
assert.ok(view.includes('Cliente incluído no SPC:'));
assert.ok(view.includes('conferenceData:task.adminCancellationData?.conferenceData'));
const client=readFileSync('src/components/ProcessClientTab.tsx','utf8');
assert.ok(client.includes('spcReviewStatusLabel(task),readOnly:true'));
console.log('SPC: resposta explícita, persistência e conferência independentes.');
