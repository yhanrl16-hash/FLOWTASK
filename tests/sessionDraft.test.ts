import assert from 'node:assert/strict';
import {
 DRAFT_TTL_MS,draftStorageKey,readSessionDraft,writeSessionDraft,
 clearSessionDraftScope,clearSessionDraftsForUser,
} from '../src/hooks/useSessionDraftState';

const cache=new Map<string,string>();
const storage={
 get length(){return cache.size;},
 getItem:(key:string)=>cache.get(key)??null,
 setItem:(key:string,value:string)=>{cache.set(key,value);},
 removeItem:(key:string)=>{cache.delete(key);},
 key:(i:number)=>[...cache.keys()][i]??null,
 clear:()=>{cache.clear();},
};
Object.defineProperty(globalThis,'window',{value:{sessionStorage:storage},configurable:true});

assert.ok(draftStorageKey('user A','edit:task 1','name').includes('user%20A'),'chave não pode misturar usuários');
assert.equal(readSessionDraft('a','new-process','cliente',''), '');
assert.equal(writeSessionDraft('a','new-process','cliente','RAIMUNDA'),true);
assert.equal(writeSessionDraft('a','comment-generator','model','municipal_title_fee'),true);
assert.equal(writeSessionDraft('b','new-process','cliente','OUTRO'),true);
assert.equal(readSessionDraft('a','new-process','cliente',''),'RAIMUNDA');
assert.equal(readSessionDraft('b','new-process','cliente',''),'OUTRO');
assert.equal(readSessionDraft('a','new-process','outro','padrão'),'padrão');
assert.equal(writeSessionDraft('a','new-process','parcelas',{values:[46.10,100.00]}),true);
assert.deepEqual(readSessionDraft('a','new-process','parcelas',null),{values:[46.10,100.00]});

const old=draftStorageKey('a','new-process','antigo');
cache.set(old,JSON.stringify({time:Date.now()-DRAFT_TTL_MS-1,value:'expired'}));
assert.equal(readSessionDraft('a','new-process','antigo',''), '');
assert.equal(cache.has(old),false);

clearSessionDraftScope('a','new-process');
assert.equal(readSessionDraft('a','new-process','cliente',''), '');
assert.equal(readSessionDraft('b','new-process','cliente',''),'OUTRO');
assert.equal(readSessionDraft('a','comment-generator','model',''),'municipal_title_fee');

clearSessionDraftsForUser('a');
assert.equal(readSessionDraft('a','comment-generator','model',''), '');
assert.equal(readSessionDraft('b','new-process','cliente',''),'OUTRO');

cache.set(draftStorageKey('a','new-process','corrompido'),'{not json}');
assert.equal(readSessionDraft('a','new-process','corrompido','safe'),'safe');
console.log('Rascunhos locais: sessão, expiração de 8h, usuários, áreas, limpeza e entradas inválidas: OK.');
