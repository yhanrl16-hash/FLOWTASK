import assert from 'node:assert/strict';
import {build} from 'esbuild';
import {createRequire} from 'node:module';

// Run the actual listener with a synthetic Firestore stream, never a configured account.
const result=await build({
 entryPoints:['src/services/sharedProcesses.ts'],platform:'node',format:'cjs',bundle:true,write:false,
 plugins:[{name:'local-source',setup(b){
   b.onResolve({filter:/^(firebase\/firestore|\.\/accountAccess)$/},args=>({path:args.path,namespace:'mock'}));
   b.onLoad({filter:/.*/,namespace:'mock'},()=>({contents:`
     export const accessDb={},collection=()=>({}),onSnapshot=(_,options,consume,fail)=>({consume,fail,options});
     export const doc=()=>{},deleteDoc=doc,getDocs=doc,getDocsFromServer=doc,writeBatch=doc,runTransaction=doc;
   `}));
 }}]
});
const mod={exports:{}};
new Function('module','exports','require',result.outputFiles[0].text)(mod,mod.exports,createRequire(import.meta.url));
let confirmed,backup,reads=0;
const values=[];
const {consume,fail,options}=mod.exports.watchSharedProcesses(tasks=>values.push(tasks),()=>{},t=>confirmed=t,b=>backup=b);
assert.ok(options.includeMetadataChanges);
const doc=(id,name=id)=>({id,data(){reads++;return {task:{id,taskName:name}};}});
const send=(docs,changes,fromCache=false,hasPendingWrites=false)=>consume({
 docs,metadata:{fromCache,hasPendingWrites},docChanges:()=>changes.map(doc=>({doc}))
});
const a=doc('a'),b=doc('b'),c=doc('c');
send([a],[],true);
assert.equal(values.length,0);
assert.equal(backup,null);
send([a,b],[a,b]);
assert.equal(reads,2);
assert.equal(confirmed.length,2);
assert.equal(backup.documents.length,2);
send([a,b],[]);
assert.equal(values.length,1);
const edited=doc('b','edited');
send([a,edited],[edited],false,true);
assert.equal(confirmed,null);
assert.equal(backup,null);
assert.equal(values.at(-1)[0],values[0][0]);
assert.equal(values.at(-1)[1].taskName,'edited');
assert.equal(reads,3);
send([a,edited],[]);
assert.equal(confirmed[1].taskName,'edited');
assert.equal(backup.documents[1].document.task.taskName,'edited');
send([b,c],[a,c],true);
assert.equal(confirmed,null);
send([b,c],[]);
assert.deepEqual(values.at(-1).map(t=>t.id),['b','c']);
assert.equal(confirmed[0].taskName,'b');
send([c],[b]);
assert.deepEqual(backup.documents.map(d=>d.id),['c']);
send([{id:'bad',data:()=>({task:{id:'wrong'}})}],[c,{id:'bad'}]);
assert.equal(backup,null);
assert.equal(confirmed,null);
fail(new Error('simulated'));
assert.equal(backup,null);
