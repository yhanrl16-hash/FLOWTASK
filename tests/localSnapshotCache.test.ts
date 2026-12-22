import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {writeLocalSnapshot} from '../src/utils/localSnapshotCache';
import {buildGlobalStatusNotices,reconcileGlobalStatusNotices} from '../src/utils/globalStatusNotifications';

const key='gestaofluxo_tasks';
const backup='gestaofluxo_tasks_pre_firestore_backup';
const initial=[{id:'synthetic-1',name:'old'}];
const updated=[...initial,{id:'synthetic-2',name:'x'.repeat(100)}];
const map=new Map([[key,JSON.stringify(initial)]]);
let quota=true, writes=0;
const storage={
  getItem:(name:string)=>map.get(name)??null,
  setItem:(name:string,value:string)=>{
    writes++;
    if(quota)throw new DOMException('Quota exceeded','QuotaExceededError');
    map.set(name,value);
  },
};
assert.equal(writeLocalSnapshot(()=>storage,key,updated),false);
assert.equal(map.get(key),JSON.stringify(initial),'Quota does not truncate or replace existing snapshot');
assert.equal(writeLocalSnapshot(()=>storage,backup,initial,true),false);
assert.equal(map.has(backup),false);
assert.equal(writeLocalSnapshot(()=>storage,key,initial),true,'Unchanged snapshot needs no write');
assert.equal(writes,2);
assert.equal(writeLocalSnapshot(()=>{throw new DOMException('Denied','SecurityError');},key,updated),false);
const circular:Record<string,unknown>={};circular.self=circular;
assert.equal(writeLocalSnapshot(()=>storage,key,circular),false);
quota=false;
assert.equal(writeLocalSnapshot(()=>storage,backup,initial,true),true);
assert.equal(writeLocalSnapshot(()=>storage,key,updated),true,'Full cache can recover without cleanup');
assert.equal(map.get(key),JSON.stringify(updated));
assert.equal(writeLocalSnapshot(()=>storage,backup,updated,true),true);
assert.equal(map.get(backup),JSON.stringify(initial),'Legacy backup must never be overwritten');
quota=true;
assert.equal(writeLocalSnapshot(()=>storage,'gestaofluxo_stages',[{id:'synthetic-stage'}]),false);
const config={firestoreReady:true,firestoreError:'',pendingWrites:0,
  stagesReady:true,stageError:'',assigneeUnavailable:false,assigneeMessage:'',
  googleSheetsEnabled:false,googleSheetsMessage:'',localCacheWarning:'Não foi possível atualizar a cópia local.'};
const notices=buildGlobalStatusNotices(config);
assert.deepEqual(notices.map(n=>n.id),['system-status:local-cache']);
assert.equal(notices[0].severity,'warning');
assert.equal(notices[0].pinned,true);
assert.deepEqual(reconcileGlobalStatusNotices(notices,buildGlobalStatusNotices({...config,localCacheWarning:''})),[]);
assert.ok(buildGlobalStatusNotices({...config,pendingWrites:1}).some(n=>n.id==='system-status:firestore-progress'));
const app=readFileSync('src/App.tsx','utf8');
assert.match(app,/if\(initialLocal\.current\.length&&!legacyBackupReady\.current\)/);
assert.match(app,/if\(sharedReady\)persistTasksCache\(tasks\)/);
assert.match(app,/persistTasksCache\(importedTasks\)/);
assert.match(app,/writeLocalSnapshot\(\(\)=>localStorage,'gestaofluxo_stages',stages\)/);
assert.doesNotMatch(app,/localStorage\.setItem\('gestaofluxo_tasks',\s*JSON\.stringify\((?:tasks|importedTasks)\)/);
assert.match(app,/watchSharedProcesses\(remote=>/);
assert.match(app,/localCacheWarning:/);
console.log('Cache local: quota, backup preservado, recuperação e aviso independente do Firestore OK.');
