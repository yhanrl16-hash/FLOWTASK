import assert from 'node:assert/strict';
import type {ProcessTask} from '../src/types';
import {INITIAL_STAGES} from '../src/data/mockData';
import {processRegistrationUser} from '../src/utils/processRegistrationUser';
import {buildSystemApprovalNotes,buildSystemForwardedNote} from '../src/utils/systemApprovalNotes';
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
const notes=[...buildSystemApprovalNotes(records,INITIAL_STAGES),buildSystemForwardedNote([{...task,approvalForwardedAt:'2026-12-21T10:00:00Z'}],INITIAL_STAGES,now),buildSystemCorrectionNote(records,INITIAL_STAGES,now),buildSystemPendingNote(records,INITIAL_STAGES,now)];
for(const note of notes){
 if(note.kind==='correction')assert.match(note.content,/USUÁRIO DE CADASTRO: Usuária original/,note.kind);
 else assert.doesNotMatch(note.content,/USUÁRIO DE CADASTRO:/,note.kind);
 assert.doesNotMatch(note.content,/USUÁRIO DE CADASTRO: Responsável atual/);
 assert.equal((note.content.match(/USUÁRIO DE CADASTRO:/g)||[]).length,note.kind==='correction'?note.count:0);
}
assert.doesNotMatch(buildSystemApprovalNotes([{...task,customFields:{}}],INITIAL_STAGES)[0].content,/USUÁRIO DE CADASTRO:/);
assert.doesNotMatch(generateApprovalProcessesSummary([task],INITIAL_STAGES,now),/USUÁRIO DE CADASTRO/,'Não alterar texto oficial do gerador de aprovação');
assert.equal(JSON.stringify(records),before);
console.log('Usuário de cadastro original exclusivamente nas notas de correção: aliases, mapeamento CSV, divergência, ausência, criação nativa e leitura exclusiva.');
