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
assert.equal(ready.count,1);assert.match(ready.content,/1\. ID: JUR/);// Solicitação de 22/12/2026: pendentes de envio apresentam o caminho.
assert.match(ready.content,/CAMINHO: PASTA-JUR/);assert.doesNotMatch(ready.content,/ID: APP|ID: CONF/);
assert.doesNotMatch(generateApprovalProcessesSummary(tasks,INITIAL_STAGES),/CAMINHO:/);
assert.equal(buildSystemApprovalNotes(tasks,INITIAL_STAGES).length,1);
const pending=buildProcessStageNote('pendings',tasks,INITIAL_STAGES,'Distrato Bilateral');
assert.match(pending.content,/ID da tarefa: BI/);assert.doesNotMatch(pending.content,/ID da tarefa: UNI|ID da tarefa: CONF|ID da tarefa: JUR/);
assert.equal(JSON.stringify(tasks),before);
const css=readFileSync('src/components/ProcessNotesLayout.css','utf8');
const list=readFileSync('src/components/ProcessListView.tsx','utf8');
const app=readFileSync('src/App.tsx','utf8');
assert.doesNotMatch(css,/max-height:min\(/);
assert.doesNotMatch(css,/minmax\(290px/,'Sem divisão lateral: notas abaixo da lista');
assert.ok(list.indexOf('<ProcessNotesSplit note={processHub?metricsNote:undefined}>')<list.indexOf('<div className="ft-hub-metrics">'));
assert.ok(list.lastIndexOf('</ProcessNotesSplit>')>list.indexOf('ref={hubWorkspaceRef}'));
assert.doesNotMatch(app,/metricsNote=\{renderProcessNote\('(?:conference|pendings)'\)\}/);
assert.match(readFileSync('src/components/NotesView.tsx','utf8'),/buildProcessStageNote\('pendings',tasks,stages,pendingDistratoFilter\)/);
console.log('Filtro independente, numeração e impressão coerentes, caminho ausente na aprovação e correção, conferência sem nota.');
