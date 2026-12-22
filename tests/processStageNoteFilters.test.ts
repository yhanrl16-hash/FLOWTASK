import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {buildProcessStageNote,NOTE_DISTRATO_OPTIONS} from '../src/utils/processStageNotes';
import {buildSystemApprovalNotes} from '../src/utils/systemApprovalNotes';
import {generateApprovalProcessesSummary} from '../src/utils/approvalProcessSummary';
import {INITIAL_STAGES} from '../src/data/mockData';
import type {ProcessTask,ProcessCategory} from '../src/types';

const task=(id:string,category:ProcessCategory,currentStageId:string):ProcessTask=>({
 id,processNumber:'PROC-'+id,clientId:id,clientName:'Sintético '+id,category,priority:'normal',currentStageId,archiveMedium:'fisico',customFields:{'Caminho da pasta':'PASTA-'+id,'USR. CADASTRO':'Cadastro sintético'},pendings:[{id:'p-'+id,description:'Pendência '+id,status:'pendente',assignee:'Equipe',createdAt:'2026-12-21T14:00:00Z',deadline:''}],history:[],comments:[],approvals:[],documents:[],
} as ProcessTask);
const tasks=[task('UNI','Distrato Unilateral','stage-3'),task('BI','Distrato Bilateral','stage-3'),task('JUR','Acordo Jurídico','stage-5'),task('APP','Distrato Bilateral','stage-5'),task('CONF','Distrato Unilateral','stage-2')];
const before=JSON.stringify(tasks);
assert.deepEqual(NOTE_DISTRATO_OPTIONS,['all','Distrato Unilateral','Distrato Bilateral','Acordo Jurídico']);
const correction=buildProcessStageNote('correction',tasks,INITIAL_STAGES,'Distrato Bilateral');
assert.equal(correction.count,1);assert.match(correction.content,/1\. ID: BI/);assert.doesNotMatch(correction.content,/CAMINHO:|PASTA-BI/);assert.doesNotMatch(correction.content,/ID: UNI/);
assert.equal(buildProcessStageNote('correction',tasks,INITIAL_STAGES,'all').count,2);
assert.equal(buildProcessStageNote('correction',tasks,INITIAL_STAGES,'Acordo Jurídico').count,0);
const ready=buildProcessStageNote('ready',tasks,INITIAL_STAGES,'Acordo Jurídico');
assert.equal(ready.count,1);assert.match(ready.content,/1\. ID: JUR/);assert.match(ready.content,/CAMINHO: PASTA-JUR/);assert.doesNotMatch(ready.content,/USUÁRIO DE CADASTRO:|ID: APP|ID: CONF/);
assert.doesNotMatch(generateApprovalProcessesSummary(tasks,INITIAL_STAGES),/CAMINHO:/);
assert.equal(buildSystemApprovalNotes(tasks,INITIAL_STAGES).length,1);
const conference=buildProcessStageNote('conference',tasks,INITIAL_STAGES,'Distrato Unilateral');
assert.equal(conference.count,1);assert.match(conference.content,/1\. ID: CONF/);assert.doesNotMatch(conference.content,/CAMINHO:|PASTA-CONF|ID: UNI|ID: APP/);
assert.match(conference.content,/USUÁRIO DE CADASTRO: Cadastro sintético/);
assert.equal(buildProcessStageNote('conference',tasks,INITIAL_STAGES,'Distrato Bilateral').count,0);
const pending=buildProcessStageNote('pendings',tasks,INITIAL_STAGES,'Distrato Bilateral');
assert.match(pending.content,/ID da tarefa: BI/);assert.doesNotMatch(pending.content,/ID da tarefa: UNI|ID da tarefa: CONF|ID da tarefa: JUR/);
assert.equal(JSON.stringify(tasks),before);
const list=readFileSync('src/components/ProcessListView.tsx','utf8');
const app=readFileSync('src/App.tsx','utf8');
assert.doesNotMatch(list,/\bProcessNotesSplit\b|\bmetricsNote\b|ft-process-note-panel/);
assert.ok(list.includes('<div className="ft-hub-metrics">'),'Indicadores do hub preservados');
assert.ok(list.includes('ref={hubWorkspaceRef}'),'Área dos processos preservada');
assert.doesNotMatch(app,/\brenderProcessNote\b|\bProcessNotesSplit\b|\bProcessStageNote\b|\bmetricsNote\b/);
assert.match(app,/enableApprovalSummary=\{approvalTab==='pending'\}/);
assert.match(readFileSync('src/components/NotesView.tsx','utf8'),/buildProcessStageNote\('pendings',tasks,stages,pendingDistratoFilter\)/);
console.log('Filtro independente, numeração e impressão coerentes, caminho somente na nota de aprovação, cartões somente na Central.');
