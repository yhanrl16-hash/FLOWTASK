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
assert.ok(source.length<30000,'Evitar repetição acidental de milhares de linhas');
console.log('Firestore: blocos únicos, presença, aceite obrigatório, acesso fechado e estrutura equilibrada: OK.');

