import assert from 'node:assert/strict';
import type {ProcessTask,Stage,ProcessCategory} from '../src/types';
import {INITIAL_STAGES} from '../src/data/mockData';
import {stageDockLists} from '../src/utils/stageDockRouting';
import {buildSystemConferenceNote} from '../src/utils/systemConferenceNote';
import {buildProcessStageNote} from '../src/utils/processStageNotes';

const now=new Date('2026-12-22T14:00:00Z');
const custom={...INITIAL_STAGES[1],id:'custom-review',name:'Revisão técnica',dockDestination:'conference'} as Stage;
const excluded={...INITIAL_STAGES[1],id:'other-review',name:'Em conferência (outra fila)',dockDestination:'all_tasks'} as Stage;
const stages=[...INITIAL_STAGES,custom,excluded];
const task=(id:string,currentStageId:string,category:ProcessCategory='Distrato Unilateral',extra:Partial<ProcessTask>={}):ProcessTask=>({
 id,clientId:id,clientName:'Pessoa sintética '+id,category,currentStageId,priority:'normal',archiveMedium:'fisico',
 customFields:{'USR. CADASTRO':'Operador sintético','CAMINHO DO PROCESSO':'PASTA TESTE'},comments:[],history:[],approvals:[],pendings:[],documents:[],
 ...extra,
} as ProcessTask);
const active=task('A','stage-2');
const tasks=[active,active,task('B','custom-review','Distrato Bilateral',{approvalForwardedAt:'2026-12-21T14:00:00Z'}),
 task('C','stage-1'),task('D','stage-5'),task('E','stage-2','Distrato Unilateral',{isArchived:true}),task('F','other-review')];
const before=JSON.stringify(tasks);
const note=buildSystemConferenceNote(tasks,stages,now);
assert.equal(note.id,'system-approvals-conference');
assert.equal(note.count,stageDockLists(tasks,stages).conference.length);
assert.equal(note.count,2);
assert.match(note.content,/RESUMO DOS PROCESSOS EM CONFERÊNCIA/);
assert.match(note.content,/1\. ID: A/);
assert.match(note.content,/2\. ID: B/);
assert.doesNotMatch(note.content,/ID: [CDEF]|CAMINHO:|PASTA TESTE/);
assert.equal((note.content.match(/USUÁRIO DE CADASTRO: Operador sintético/g)||[]).length,2);
assert.deepEqual(buildProcessStageNote('conference',tasks,stages).content,note.content,'A Central e a aba usam o mesmo gerador da fila');
const filtered=buildProcessStageNote('conference',tasks,stages,'Distrato Bilateral');
assert.equal(filtered.count,1);
assert.match(filtered.content,/1\. ID: B/);
assert.doesNotMatch(filtered.content,/ID: A/);
assert.equal(buildSystemConferenceNote(tasks.map(t=>t.id==='A'?{...t,currentStageId:'stage-5'}:t),stages,now).count,1);
assert.match(buildSystemConferenceNote([],stages,now).content,/Nenhum processo nesta situação/);
assert.equal(JSON.stringify(tasks),before);
console.log('Conferência: mesma fila, rotas configuradas, deduplicação, filtro, saída de etapa e leitura exclusiva.');
