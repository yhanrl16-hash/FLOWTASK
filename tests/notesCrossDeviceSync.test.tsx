import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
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

const viewMarkupSource=readFileSync('src/components/NotesView.tsx','utf8');
// NotesView exige AccessGate: não renderizar fora de sessão autenticada.
assert.match(viewMarkupSource,/Notas públicas da equipe e notas privadas da sua conta/);
assert.match(viewMarkupSource,/Compartilhar notas antigas deste navegador/);
assert.match(viewMarkupSource,/Carregando notas da conta/);
assert.match(viewMarkupSource,/const \{profile\}=useAccess\(\)/,'Quadro requer contexto de identidade autenticada');
assert.ok(!legacyNotesFromBrowser().some(note=>note.updatedById),'Legado não deve ganhar identidade de autor automaticamente');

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
assert.match(service,/onSnapshot\(noteCollection\(uid,visibility\),\{includeMetadataChanges:true\}/);
assert.match(service,/updateDoc\(noteRef\(uid,id,visibility\),\{\.\.\.patch,updatedAt:serverTimestamp\(\),updatedById:uid,updatedByName:actorName\}\)/);
assert.match(service,/runTransaction\(accessDb/);
assert.match(service,/if\(snapshot.exists\(\)\)return false/,'Migração não deve substituir notas já salvas na nuvem');
assert.match(service,/auth.currentUser\?\.uid!==uid/,'Operações devem exigir a sessão correta');

const view=readFileSync('src/components/NotesView.tsx','utf8');
const app=readFileSync('src/App.tsx','utf8');
assert.match(app,/<NotesView uid=\{currentUser.id\} tasks=\{tasks\} stages=\{stages\}/,'Notas recebem lista oficial de processos e etapas');
assert.match(view,/for\(const \[id,draft\] of drafts.current\)/,'Texto digitado não pode ser sobrescrito por snapshot antigo');
assert.match(view,/const previous=queue.current.get\(id\)\|\|Promise.resolve\(\)/,'Edições devem ser sequenciadas por nota');
assert.match(view,/onChange=\{patch=>edit\(noteKey\(note\),patch\)\}/);
assert.match(view,/Excluir esta nota para todos os usuários do FLOWTASK/);
assert.match(view,/onDelete=\{\(\)=>remove\(noteKey\(note\)\)\}/);
assert.match(view,/setSubscriptionAttempt\(value=>value\+1\)/,'Reenviar deve reiniciar a escuta Firestore');
assert.match(view,/if\(subscribedUid.current!==uid\)/,'Reconectar com mesmo UID não pode apagar rascunhos pendentes');
assert.match(view,/\[uid,subscriptionAttempt\]/,'Nova tentativa deve recriar a assinatura em tempo real');
console.log('Notas públicas e privadas: permissões, sincronização e importação consentida verificadas.');
