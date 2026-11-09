import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import React from 'react';
import {renderToStaticMarkup} from 'react-dom/server';
import {NotesView} from '../src/components/NotesView';
import {legacyNotesFromBrowser,noteMigrationDone,NOTES_MIGRATION_PREFIX,LEGACY_NOTES_KEY} from '../src/services/sharedNotes';

const store=new Map<string,string>();
Object.defineProperty(globalThis,'localStorage',{configurable:true,value:{
 getItem:(key:string)=>store.get(key)||null,
 setItem:(key:string,value:string)=>{store.set(key,value);},
 removeItem:(key:string)=>{store.delete(key);}
}});
store.set(LEGACY_NOTES_KEY,JSON.stringify([
 {id:'note-1',title:'Meu lembrete',content:'Teste de migração',color:'#bfdbfe',updatedAt:'2026-11-07T12:00:00Z'},
 {id:'note-2',title:'Outro',content:'',color:'#fde68a',updatedAt:'2026-11-07T13:00:00Z'},
 {id:'invalid',title:123,content:'',color:'#fde68a'}
]));
assert.equal(legacyNotesFromBrowser().length,2);
assert.equal(legacyNotesFromBrowser()[0].color,'#bfdbfe');
assert.equal(noteMigrationDone('uid-1'),false);
store.set(NOTES_MIGRATION_PREFIX+'uid-1','done');
assert.equal(noteMigrationDone('uid-1'),true);
assert.equal(noteMigrationDone('uid-2'),false,'A migração deve ser por conta');

const html=renderToStaticMarkup(<NotesView uid="uid-2"/>);
assert.match(html,/Notas compartilhadas entre todos os usuários ativos do FLOWTASK/);
assert.match(html,/Compartilhar notas antigas deste navegador/);
assert.doesNotMatch(html,/Meu lembrete/,'O legado não pode ser atribuído automaticamente a outra conta');
assert.match(html,/Carregando notas da conta/);

const rules=readFileSync('firestore.rules','utf8');
assert.match(rules,/match \/flowtaskUserNotes\/\{uid\}\/notes\/\{noteId\}/);
assert.match(rules,/allow get,list: if active\(\) && uid==request.auth.uid/);
assert.match(rules,/allow create: if active\(\) && uid==request.auth.uid/);
assert.match(rules,/allow update: if active\(\) && uid==request.auth.uid/);
assert.match(rules,/allow delete: if active\(\) && uid==request.auth.uid/);
assert.match(rules,/match \/flowtaskSharedNotes\/\{noteId\}/);
const sharedRules=rules.slice(rules.indexOf('match /flowtaskSharedNotes/{noteId}'),rules.indexOf('match /{document=**}',rules.indexOf('match /flowtaskSharedNotes/{noteId}')));
assert.match(sharedRules,/allow get,list: if active\(\)/);
assert.match(sharedRules,/allow create: if active\(\)/);
assert.match(sharedRules,/allow update: if active\(\)/);
assert.match(sharedRules,/allow delete: if active\(\)/);
assert.ok(sharedRules.includes("noteId.matches('^[A-Za-z0-9_-]{1,100}$')"));
assert.match(rules,/request.resource.data.updatedAt==request.time/);

const service=readFileSync('src/services/sharedNotes.ts','utf8');
assert.match(service,/onSnapshot\(noteCollection\(uid\),\{includeMetadataChanges:true\}/);
assert.match(service,/updateDoc\(noteRef\(uid,id\),\{\.\.\.patch,updatedAt:serverTimestamp\(\)\}\)/);
assert.match(service,/runTransaction\(accessDb/);
assert.match(service,/if\(snapshot.exists\(\)\)return false/,'Migração não deve substituir notas já salvas na nuvem');
assert.match(service,/auth.currentUser\?\.uid!==uid/,'Operações devem exigir a sessão correta');

const view=readFileSync('src/components/NotesView.tsx','utf8');
const app=readFileSync('src/App.tsx','utf8');
assert.match(app,/<NotesView uid=\{currentUser.id\}\/>/);
assert.match(view,/for\(const \[id,draft\] of drafts.current\)/,'Texto digitado não pode ser sobrescrito por snapshot antigo');
assert.match(view,/const previous=queue.current.get\(id\)\|\|Promise.resolve\(\)/,'Edições devem ser sequenciadas por nota');
assert.match(view,/onChange=\{patch=>edit\(note.id,patch\)\}/);
assert.match(view,/Excluir esta nota para todos os usuários do FLOWTASK/);
assert.match(view,/onDelete=\{\(\)=>remove\(note.id\)\}/);
console.log('Notas compartilhadas e notas privadas legadas: permissões, sincronização e importação consentida verificadas.');
\)/);
assert.match(rules,/createdAt==resource.data.createdAt/);
assert.match(rules,/request.resource.data.updatedAt==request.time/);

const service=readFileSync('src/services/sharedNotes.ts','utf8');
assert.match(service,/onSnapshot\(noteCollection\(uid\),\{includeMetadataChanges:true\}/);
assert.match(service,/updateDoc\(noteRef\(uid,id\),\{\.\.\.patch,updatedAt:serverTimestamp\(\)\}\)/);
assert.match(service,/runTransaction\(accessDb/);
assert.match(service,/if\(snapshot.exists\(\)\)return false/,'Migração não deve substituir notas já salvas na nuvem');
assert.match(service,/auth.currentUser\?\.uid!==uid/,'Operações devem exigir a sessão correta');

const view=readFileSync('src/components/NotesView.tsx','utf8');
const app=readFileSync('src/App.tsx','utf8');
assert.match(app,/<NotesView uid=\{currentUser.id\}\/>/);
assert.match(view,/for\(const \[id,draft\] of drafts.current\)/,'Texto digitado não pode ser sobrescrito por snapshot antigo');
assert.match(view,/const previous=queue.current.get\(id\)\|\|Promise.resolve\(\)/,'Edições devem ser sequenciadas por nota');
assert.match(view,/onChange=\{patch=>edit\(note.id,patch\)\}/);
assert.match(view,/Excluir esta nota para todos os usuários do FLOWTASK/);
assert.match(view,/onDelete=\{\(\)=>remove\(note.id\)\}/);
console.log('Notas multi-dispositivo: isolamento por UID, tempo real, migração consentida e exclusão global verificadas.');
