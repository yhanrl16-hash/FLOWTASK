import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';

const source=readFileSync('firestore.rules','utf8');
const required=[
'match /flowtaskProcesses/{processId}',
'match /flowtaskAccounts/{uid}',
'match /flowtaskPolicyAcceptances/{uidVersion}',
'match /flowtaskPresenceSessions/{sessionId}',
'match /{document=**}',
'function acceptedPolicy()',
'function validPresence(d)',
'function validPresenceLocation(location)',
];
for(const item of required){
 assert.equal(source.split(item).length-1,1,`Regra única obrigatória: ${item}`);
}
assert.ok(source.includes("allow read,write: if false;"),'Negar demais coleções por padrão');
assert.ok(source.includes("resource.data.uid==request.auth.uid"),'Presença não pode ser alterada por terceiros');
assert.ok(source.includes("&& acceptedPolicy();"),'Proteção deve exigir política aceita');
assert.ok(source.includes("sessionId.matches('^'+request.auth.uid+'_[A-Za-z0-9-]{36}$')"),'Identificação de sessão completa');
const presenceBlock=source.slice(source.indexOf('function validPresenceLocation'),source.indexOf('// Permission to create'));
assert.ok(presenceBlock.includes("!('location' in d) || validPresenceLocation(d.location)"),'Localização opcional com lista fixa');
assert.ok(presenceBlock.includes("!('isVisible' in d) || d.isVisible is bool"),'Visibilidade opcional e booleana');
assert.ok(presenceBlock.includes("affectedKeys().hasOnly(['lastSeen','expiresAt','location','isVisible'])"),'Atualização de presença não deve permitir alterar identidade');
assert.ok(!source.includes("allow read, write: if true"),'Não permitir exposição de banco');

// A atualização de processos legados pode manter metadados históricos sem editá-los.
const processRules=source.slice(source.indexOf('function validProcess(d,id)'),source.indexOf('// Notas particulares'));
assert.ok(processRules.includes('function validProcessUpdate(d,id)'), 'Validador de atualização histórica deve existir');
assert.ok(processRules.includes("d.diff(resource.data).affectedKeys().hasOnly(['task','updatedAt'])"),
 'Nenhum metadado legado pode ser criado, modificado ou removido');
assert.ok(processRules.includes('allow create: if processWriter(\'create\') && validProcess(request.resource.data,processId)'),
 'Criação continua com o validador original estrito');
assert.ok(processRules.includes('allow update: if validProcessUpdate(request.resource.data,processId)'),
 'Atualização aplica apenas validador compatível');
assert.ok(processRules.includes("request.resource.data.task.id==resource.data.task.id"),
 'A identidade do processo não pode ser alterada pela transição');
assert.ok(processRules.includes("(processWriter('edit') || (processWriter('approve') && stageOnlyChange()) || (processWriter('transfer') && transferOnlyChange()))"),
 'Permissões atuais de edição e transferência devem permanecer');
assert.ok(source.includes('&& acceptedPolicy();'), 'Aceite obrigatório permanece');

// A publicação anterior falhou porque a expressão do ID de notas foi cortada.
const noteRules=source.slice(source.indexOf('match /flowtaskUserNotes/{uid}/notes/{noteId}'),source.indexOf('match /{document=**}'));
assert.ok(noteRules.length>100,'Regras das notas precisam existir antes do bloqueio final.');
const noteIdPattern="noteId.matches('^[A-Za-z0-9_-]{1,100}"+String.fromCharCode(36)+"')";
assert.ok(noteRules.includes(noteIdPattern),'Regra do identificador da nota deve estar completa.');
assert.ok(noteRules.includes('allow get,list: if active() && uid==request.auth.uid'),'Notas devem ser visíveis somente ao proprietário ativo.');
assert.ok(noteRules.includes('allow create: if active() && uid==request.auth.uid'),'Criação de notas restrita ao próprio usuário.');
assert.ok(noteRules.includes('allow update: if active() && uid==request.auth.uid'),'Edição de notas restrita ao próprio usuário.');
assert.ok(noteRules.includes('allow delete: if active() && uid==request.auth.uid'),'Exclusão de notas restrita ao próprio usuário.');
assert.equal(source.split('match /{document=**}').length-1,1,'A regra final de negação deve existir uma única vez.');
const privateNotes=noteRules.slice(0,noteRules.indexOf('match /flowtaskSharedNotes/{noteId}'));
const sharedNotes=noteRules.slice(noteRules.indexOf('match /flowtaskSharedNotes/{noteId}'));
assert.equal(privateNotes.split('validSharedNote(request.resource.data)').length-1,2,'Notas privadas devem validar criação e edição.');
assert.equal(sharedNotes.split('validSharedNote(request.resource.data)').length-1,2,'Notas compartilhadas devem validar criação e edição com autoria do membro ativo.');
assert.ok(source.includes('function validSharedNote(d)'),'O validador compartilhado precisa existir');
assert.ok(source.includes('d.updatedById==request.auth.uid && d.updatedByName==member().name'),'Não permitir falsificação da autoria');
assert.ok(sharedNotes.includes('allow get,list: if active();'),'Notas de equipe somente para usuários ativos.');
assert.ok(!sharedNotes.includes('allow get,list: if true'),'Notas de equipe não podem ser públicas.');


// Balance Firestore braces, excluding strings and comment lines.
const cleaned=source.replace(/\/\/[^\n]*/g,'').replace(/'(?:\\.|[^'\\])*'/g,"''").replace(/"(?:\\.|[^"\\])*"/g,'""');
let depth=0;
for(const ch of cleaned){
 if(ch==='{')depth++;
 if(ch==='}')depth--;
 assert.ok(depth>=0,'Fechamento inesperado de bloco');
}
assert.equal(depth,0,'Todas as regras devem ter seus blocos fechados');
assert.match(source,/\}\s*\}\s*$/,'Arquivo deve encerrar com fechamento do serviço');
assert.ok(source.length<34000,'Evitar repetição acidental de milhares de linhas; a paleta autorizada ampliou o arquivo');
console.log('Firestore: blocos únicos, presença, aceite obrigatório, acesso fechado e estrutura equilibrada: OK.');

