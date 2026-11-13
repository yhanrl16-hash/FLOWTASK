import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {activeFieldEditors, createFieldPublisher, editorColor, rowField, validFieldKey} from '../src/utils/fieldPresence';

const now=1_800_000_000_000;
const stamp=(ms:number)=>({toMillis:()=>ms});
const session=(uid:string,field:string,seen=now)=>({uid,name:uid,field,lastSeen:stamp(seen),expiresAt:stamp(now+100_000)});
const rows=activeFieldEditors([
 session('self','clientName'),session('ana','clientName',now-100),session('ana','clientName'),
 session('ana','clientDoc'),session('bruno','clientName'),session('old','clientName',now-45_001),
 {...session('expired','clientName'),expiresAt:stamp(now-1)},
 {...session('invalid','clientName'),lastSeen:stamp(NaN)},session('future','clientName',now+31_000),
 {...session('bad','clientName'),field:'valor digitado pelo cliente'},
], 'self',now);
assert.deepEqual(rows.map(row=>`${row.uid}:${row.field}`),['ana:clientDoc','ana:clientName','bruno:clientName']);
assert.equal(rows.find(row=>row.uid==='ana'&&row.field==='clientName')?.lastSeen,now);
assert.equal(editorColor('ana'),editorColor('ana'));
assert.notEqual(rowField('iptu','linha-1','amount'),rowField('iptu','linha-2','amount'));
assert.notEqual(rowField('costs','linha-1','amount'),rowField('revenues','linha-1','amount'));
assert.equal(validFieldKey(rowField('custom','id com espaços:á','value')),true);
assert.equal(validFieldKey('a'.repeat(513)),false);
assert.equal(validFieldKey('<script>'),false);

const writes:(string|null)[]=[];
let release:()=>void=()=>{};
const errors:unknown[]=[];
const publisher=createFieldPublisher(async field=>{writes.push(field);if(field==='first')await new Promise<void>(resolve=>{release=resolve;});},async()=>{writes.push(null);},error=>errors.push(error));
publisher.set('first');publisher.set('second');publisher.set('third');publisher.set(null);
release();for(let i=0;i<8;i++)await Promise.resolve();
assert.deepEqual(writes,['first',null],'blur wins over delayed focus and coalesces rapid changes');
publisher.set('last');publisher.close();publisher.set('ignored');
for(let i=0;i<8;i++)await Promise.resolve();
assert.deepEqual(writes,['first',null,'last',null]);
assert.ok(errors.every(error=>error===null));
let attempts=0,failed=false;
const retry=createFieldPublisher(async()=>{if(++attempts===1)throw Error('denied');},async()=>{},error=>{failed=Boolean(error);});
retry.set('clientName');for(let i=0;i<8;i++)await Promise.resolve();assert.equal(failed,true);
retry.set('clientName');for(let i=0;i<8;i++)await Promise.resolve();assert.equal(failed,false);

const service=readFileSync('src/services/fieldPresence.ts','utf8');
assert.match(service,/let sessionCreated=false/,'A sessão deve começar como não criada');
assert.match(service,/if\(!sessionCreated \|\| !ownsSession\(\)\)return/,'Nunca excluir uma sessão ausente ou de outra conta');
assert.match(service,/await setDoc\(session,/,'A criação continua autenticada no Firestore');
assert.match(service,/sessionCreated=true/,'Somente confirmação da criação habilita exclusão');
assert.match(service,/await deleteDoc\(session\)/,'A presença confirmada é limpa ao sair');
assert.match(service,/setReadError\(fieldPresenceErrorMessage\(error\)\)/,'Diferenciar erros de leitura sem expor credenciais');
assert.match(service,/setRetryAttempt\(attempt => attempt\+1\)/,'Permitir nova inscrição após erro terminal');
const scope=readFileSync('src/components/CollaborativeProcessScope.tsx','utf8');
assert.match(scope,/Reconectar marcação/,'Oferecer reconexão na interface');
assert.match(scope,/errorMessage/,'Mostrar diagnóstico no aviso');
const rules=readFileSync('firestore.rules','utf8');
const block=rules.slice(rules.indexOf('match /editingPresence/'),rules.indexOf('   allow get,list: if active();',rules.indexOf('match /editingPresence/')));
assert.match(block,/d\.keys\(\)\.hasOnly\(\['uid','name','field','lastSeen','expiresAt'\]\)/);
assert.match(block,/d\.uid==request\.auth\.uid && d\.name==member\(\)\.name/);
assert.match(block,/allow read: if active\(\) && exists/);
assert.match(block,/allow create,update: if active\(\)/);
assert.match(block,/sessionId\.matches\('\^'\+request\.auth\.uid/);
assert.match(block,/allow delete: if active\(\) && resource\.data\.uid==request\.auth\.uid/);
assert.match(block,/d\.lastSeen==request\.time/);
console.log('Presença por campo: IDs estáveis, múltiplos usuários/abas, expiração, isolamento próprio, fila, blur/close, erros e contrato estrutural das regras verificados.');
