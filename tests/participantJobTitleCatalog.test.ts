import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {mergeJobTitleCatalog,participantJobTitleOptions,jobTitleKey} from '../src/components/accounts/JobTitlesSection';

const catalog=[{id:jobTitleKey('Arquivista'),name:'Arquivista',active:true},{id:jobTitleKey('Analista'),name:'Analista',active:false}];
const accounts=[{jobTitle:'arquivista'},{jobTitle:'Analista'},{jobTitle:'Assistente Administrativo III'}];
const titles=mergeJobTitleCatalog(catalog,accounts);
assert.equal(titles.length,3);
assert.equal(titles.find(t=>t.name==='Analista')?.active,false);
assert.ok(participantJobTitleOptions(catalog,accounts,'').some(t=>t.name==='Assistente Administrativo III'));
assert.ok(!participantJobTitleOptions(catalog,accounts,'').some(t=>t.name==='Analista'));
assert.ok(participantJobTitleOptions(catalog,accounts,'Analista').some(t=>t.name==='Analista'&&!t.active));
assert.ok(participantJobTitleOptions(catalog,accounts,'Cargo legado').some(t=>t.name==='Cargo legado'&&!t.active));
const section=readFileSync('src/components/accounts/WorkflowParticipantsSection.tsx','utf8');
assert.ok(section.includes('<SearchableSelect aria-label="Cargo do participante sem login"'));
assert.ok(section.includes('disabled={!t.active}'));
assert.ok(section.includes('...(jobTitleChanged?{jobTitle}:{})'),'Preserva cargo quando apenas outros campos são editados');
assert.ok(section.includes('setJobTitleChanged(true)'));
assert.ok(section.includes('setJobTitle(item.jobTitle||\'\');setJobTitleChanged(false)'));
assert.ok(readFileSync('src/components/AccountManagementView.tsx','utf8').includes('accounts={users} jobTitles={jobTitles}'));
console.log('Cargos de participantes: catálogo compartilhado, cargos ativos e preservação de vínculos antigos.');

const jobs=readFileSync('src/components/accounts/JobTitlesSection.tsx','utf8');
assert.ok(jobs.includes('label="Participantes sem login"'));
assert.ok(jobs.includes('updateWorkflowParticipantJobTitle(selectedParticipant.id'));
assert.ok(jobs.includes('[...users,...participants]'));
