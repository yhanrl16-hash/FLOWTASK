import assert from 'node:assert/strict';
import type {ProcessTask} from '../src/types';
import {INITIAL_STAGES} from '../src/data/mockData';
import {BUILT_IN_NOTE_TEMPLATES,buildNoteFromTemplate,mergeNoteTemplates,storedNoteTemplates,notesForLocation,fieldAllowed} from '../src/utils/systemNoteTemplates';
import {buildSystemApprovalNotes} from '../src/utils/systemApprovalNotes';

const now=new Date('2026-12-22T14:00:00Z');
const task={id:'n1',processNumber:'PROC-1',clientId:'T1',clientName:'Cliente sintético',category:'Distrato Unilateral',priority:'normal',currentStageId:'stage-5',customFields:{'Caminho da pasta':'PASTA-1','USR. CADASTRO':'Cadastro sintético'},history:[],comments:[],pendings:[],documents:[],approvals:[],auditLogs:[]} as unknown as ProcessTask;
const [ready]=BUILT_IN_NOTE_TEMPLATES;
assert.deepEqual(storedNoteTemplates(mergeNoteTemplates([])),[],'Originais intactos não são gravados');
assert.equal(buildNoteFromTemplate(ready,[task],INITIAL_STAGES,now).content,buildSystemApprovalNotes([task],INITIAL_STAGES)[0].content,'Original usa o gerador oficial');

const custom=mergeNoteTemplates([{id:'note-x',name:'Minha nota',title:'Minha nota',source:'ready',customized:true,active:true,numbering:true,groupBy:'none',locations:['central'],viewerRoles:['Gestor'],
 parts:[{type:'text',text:'Conferir:'},{type:'field',field:'clientName'},{type:'field',field:'registrationUser'}]}]).find(t=>t.id==='note-x')!;
assert.equal(fieldAllowed('registrationUser','ready'),false);
assert.equal(custom.parts.length,2,'Usuário de cadastro descartado fora da correção');
const note=buildNoteFromTemplate(custom,[task,{...task}],INITIAL_STAGES,now);
assert.equal(note.count,1);
assert.match(note.content,/1\. Conferir:\n {3}Cliente: Cliente sintético/);
assert.doesNotMatch(note.content,/Cadastro sintético/);
assert.equal(buildNoteFromTemplate({...custom,categories:['Acordo Jurídico']},[task],INITIAL_STAGES,now).count,0);
assert.equal(notesForLocation([custom],'central','Visualização').length,0);
assert.equal(notesForLocation([custom],'central','Gestor').length,1);
assert.equal(notesForLocation([custom],'central','Administrador').length,1);
assert.equal(notesForLocation([{...custom,active:false}],'central','Gestor').length,0);
const deactivated=mergeNoteTemplates([{...ready,active:false}]);
assert.equal(deactivated[0].customized,false);
assert.equal(storedNoteTemplates(deactivated).length,1);
console.log('Modelos de notas: originais preservados, campos permitidos, filtros, permissões e ativação.');
