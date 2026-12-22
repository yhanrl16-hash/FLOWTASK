import assert from 'node:assert/strict';
import type {ProcessTask} from '../src/types';
import {INITIAL_STAGES} from '../src/data/mockData';
import {processRegistrationUser} from '../src/utils/processRegistrationUser';
import {buildSystemApprovalNotes} from '../src/utils/systemApprovalNotes';
import {buildSystemConferenceNote} from '../src/utils/systemConferenceNote';
import {buildSystemCorrectionNote} from '../src/utils/systemCorrectionNote';
import {buildSystemPendingNote} from '../src/utils/systemPendingNote';
import {generateApprovalProcessesSummary} from '../src/utils/approvalProcessSummary';

const now=new Date('2026-12-21T14:00:00Z');
const task={id:'sample',processNumber:'PROC-TESTE',clientId:'TESTE',clientName:'Cliente sintético',category:'Distrato Unilateral',priority:'normal',currentStageId:'stage-5',currentAssignee:'Responsável atual',archiveMedium:'fisico',customFields:{'USR. CADASTRO':'Usuária original'},history:[],auditLogs:[],comments:[],pendings:[],documents:[],approvals:[]} as ProcessTask;
assert.equal(processRegistrationUser(task),'Usuária original');
assert.equal(processRegistrationUser({...task,customFields:{field1:'Outra pessoa'},customFieldLabels:{field1:'Usuário de cadastro original'}}),'Outra pessoa');
assert.equal(processRegistrationUser({...task,customFields:{usrCadastro:'Operador sintético'}}),'Operador sintético');
assert.equal(processRegistrationUser({...task,customFields:{'USR. CADASTRO':'Ana','Usuário de cadastro':'Bruno'}}),'Divergência: Ana | Bruno');
assert.equal(processRegistrationUser({...task,customFields:{}}),'');
const audit={id:'a',timestamp:now.toISOString(),user:'Criador nativo',action:'Criação de Processo'};
assert.equal(processRegistrationUser({...task,customFields:{},auditLogs:[audit,{...audit,action:'Alteração de Processo',user:'Editor posterior'}]}),'Criador nativo');
const csvImport={source:'administrative-csv',key:'CSV-TESTE',importedAt:now.toISOString(),importedBy:'Importador distinto',amountMeaning:'sourceValues',headers:['Colaborador','USR. CADASTRO'],row:['Autora CSV',''],columnMapping:{USRCADASTRO:'Colaborador'}} as NonNullable<ProcessTask['csvImport']>;
assert.equal(processRegistrationUser({...task,customFields:{},csvImport}),'Autora CSV');
assert.equal(processRegistrationUser({...task,customFields:{},csvImport:{...csvImport,row:['','']},auditLogs:[audit]}),'','Não atribuir ao importador nem ao criador de registro importado');
assert.equal(processRegistrationUser({...task,csvImport}),'Usuária original','Dados atuais prevalecem sobre snapshot de importação');

const conference={...task,id:'conference',currentStageId:'stage-2'};
const correction={...task,id:'correction',currentStageId:'stage-3',pendings:[{id:'p',description:'Corrigir cadastro',status:'pendente',assignee:'Equipe',createdAt:now.toISOString(),deadline:''}]} as ProcessTask;
const records=[task,conference,correction],before=JSON.stringify(records);
const notes=[...buildSystemApprovalNotes(records,INITIAL_STAGES),buildSystemConferenceNote(records,INITIAL_STAGES,now),buildSystemCorrectionNote(records,INITIAL_STAGES,now),buildSystemPendingNote(records,INITIAL_STAGES,now)];
for(const note of notes.filter(note=>note.kind!=='ready')){
 assert.match(note.content,/USUÁRIO DE CADASTRO: Usuária original/,note.kind);
 assert.doesNotMatch(note.content,/USUÁRIO DE CADASTRO: Responsável atual/);
 assert.equal((note.content.match(/USUÁRIO DE CADASTRO:/g)||[]).length,note.count);
}
const ready=notes[0];
assert.doesNotMatch(ready.content,/USUÁRIO DE CADASTRO:|Usuária original/);
assert.match(ready.content,/CAMINHO: NÃO CADASTRADO/);
const path='Z:\\Processos\\Teste\\Arquivo.pdf';
const currentPath={...task,customFields:{...task.customFields,'CAMINHO DO PROCESSO':path},comments:[{id:'path',authorName:'Equipe',authorRole:'Teste',content:'Caminho do processo: CAMINHO ANTIGO',createdAt:now.toISOString(),isResolved:false}]};
const withPath=buildSystemApprovalNotes([currentPath],INITIAL_STAGES)[0];
assert.ok(withPath.content.includes('CAMINHO: '+path),'Caminho cadastrado em Documentos prevalece e conserva o texto');
assert.doesNotMatch(withPath.content,/CAMINHO ANTIGO|USUÁRIO DE CADASTRO/);
const legacy={...task,customFields:{'USR. CADASTRO':'Usuária original'},comments:currentPath.comments};
assert.match(buildSystemApprovalNotes([legacy],INITIAL_STAGES)[0].content,/CAMINHO: CAMINHO ANTIGO/,'Preservar caminho legado do comentário');
assert.match(buildSystemApprovalNotes([{...task,customFields:{'CAMINHO DO PROCESSO':'NÃO INFORMADO'}}],INITIAL_STAGES)[0].content,/CAMINHO: NÃO CADASTRADO/);
assert.doesNotMatch(buildSystemCorrectionNote([{...currentPath,currentStageId:'stage-3'}],INITIAL_STAGES,now).content,/CAMINHO:|Arquivo\.pdf/,'A correção continua sem caminho');
assert.doesNotMatch(generateApprovalProcessesSummary([task],INITIAL_STAGES,now),/USUÁRIO DE CADASTRO/,'Não alterar texto oficial do gerador de aprovação');
assert.equal(JSON.stringify(records),before);
console.log('Usuário de cadastro nas demais notas, caminho salvo apenas na aprovação; aliases, legado e leitura exclusiva.');
