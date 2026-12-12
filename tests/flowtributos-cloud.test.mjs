import test from 'node:test';
import assert from 'node:assert/strict';
import { parseRange, buildScript } from '../worker/flowtributos-portal.js';
import { FlowTributosJob, quotaDelay } from '../worker/index.js';

function mock(results){
 const map=new Map(),calls=[],closed=[];let alarm=null;
 const storage={get:async key=>Array.isArray(key)?new Map(key.filter(k=>map.has(k)).map(k=>[k,structuredClone(map.get(k))])):structuredClone(map.get(key)),put:async(k,v)=>{map.set(k,structuredClone(v));},deleteAll:async()=>map.clear(),setAlarm:async n=>{alarm=n;},deleteAlarm:async()=>{alarm=null;}};
 const env={FLOWTRIBUTOS_BROWSER:{script:async(code,opts)=>{
   calls.push(opts);
   const next=results.shift();if(!next)throw Error('Unexpected browser call');
   const [data,status=200,errors=[],extra={}]=next;
   return Response.json({success:status===200,result:data,errors},{status,headers:{...(status===200&&!opts.sessionId?{'cf-browser-session-id':'session-'+calls.length,'cf-browser-target-id':'target'}:{}),...extra}});
 },closeSession:async id=>{closed.push(id);}}};
 const job=new FlowTributosJob({storage,blockConcurrencyWhile:async fn=>fn()},env);
 const request=async(action,payload)=>{const r=await job.fetch(new Request('https://internal/'+action,{method:payload||action==='cancel'?'POST':'GET',...(payload?{body:JSON.stringify(payload)}:{})}));return {status:r.status,...await r.json()};};
 return {job,request,calls,closed,alarm:()=>alarm};
}

test('range validation and generated fixed scripts',()=>{
 assert.equal(parseRange('42300-42500').length,201);
 assert.deepEqual(parseRange('42300'),['42300']);
 for(const bad of ['1-501','2-1','abc','0','1;code'])assert.deepEqual(parseRange(bad),[]);
 for(const phase of ['select','extract'])assert.equal(typeof new Function('return ('+buildScript(phase,'42300')+')')(),'function');
 assert.throws(()=>buildScript('select','1;alert(1)'));
});

test('checkpoint, empty property, retry and advance through final CCI',async()=>{
 const m=mock([[{state:'selected',property:{CCI:'42300',Quadra:'70',Nome:'private'}}],[{state:'no_debts',summary:{'Total a pagar':'0,00'}}],[{state:'error'}],[{state:'error'}],[{state:'selected'}],[{state:'complete',debts:[{DUAM:'12345',Receita:'IPTU','Valor débito':'100,00'}]}]]);
 assert.equal((await m.request('start',{cci:'42300-42302',authorized:true})).ok,true);
 assert.equal((await m.request('start',{cci:'42303',authorized:true})).status,409);
 await m.job.alarm();
 let data=(await m.request('progress')).data;
 assert.equal(data.step,'extract');assert.equal(data.records[0].property.Quadra,'70');assert.equal(data.records[0].property.Nome,undefined);
 assert.equal(data.sessionId,undefined);assert.equal(data.targetId,undefined);
 await m.job.alarm();data=(await m.request('progress')).data;assert.equal(data.current,'42301');assert.equal(data.processed,1);
 for(let i=0;i<4;i++)await m.job.alarm();
 data=(await m.request('report')).data;
 assert.equal(data.phase,'incomplete');assert.equal(data.processed,3);assert.equal(data.confirmed,2);assert.equal(data.records.length,3);
 assert.equal(data.records[2].debts[0].Receita,'IPTU');assert.equal(m.alarm(),null);
 assert.equal((await m.request('start',{cci:'42305',authorized:true})).status,409);
});

test('cancellation preserves checkpoint without more browser requests',async()=>{
 const m=mock([[{state:'selected'}]]);
 await m.request('start',{cci:'1-2',authorized:true});await m.job.alarm();await m.request('cancel');
 const n=m.calls.length;await m.job.alarm();
 assert.equal(m.calls.length,n);assert.equal((await m.request('report')).data.phase,'cancelled');assert.equal(m.alarm(),null);
});

test('Browser Run rate limit waits; municipal restriction stops',async()=>{
 const m=mock([[null,429],[{state:'blocked'}]]);
 await m.request('start',{cci:'1-2',authorized:true});await m.job.alarm();
 assert.equal((await m.request('progress')).data.phase,'waiting');
 await m.job.alarm();assert.equal((await m.request('progress')).data.phase,'paused');assert.equal(m.alarm(),null);
});

test('reuses one browser session through next CCI and recovery, then closes it',async()=>{
 const m=mock([[{state:'selected'}],[{state:'no_debts'}],[{state:'error',message:'Formulário CCI não reconhecido'}],[{state:'selected'}],[{state:'complete',debts:[{DUAM:'12345',Receita:'IPTU'}]}]]);
 await m.request('start',{cci:'42300-42301',authorized:true});
 for(let i=0;i<5;i++)await m.job.alarm();
 const data=(await m.request('report')).data;
 assert.equal(data.phase,'complete');assert.equal(data.processed,2);
 assert.equal(m.calls.filter(x=>!x.sessionId).length,1);
 assert.deepEqual(m.closed,['session-1']);assert.equal(m.alarm(),null);
 assert.ok(data.logs.some(x=>x.message.includes('Formulário CCI')));
});
test('daily quota waits without advancing, respects Retry-After, and can be cancelled',async()=>{
 const m=mock([[null,429,[{code:2001,message:'Browser time limit exceeded for today'}],{'Retry-After':'60'}]]);
 await m.request('start',{cci:'42300',authorized:true});await m.job.alarm();
 const data=(await m.request('progress')).data;
 assert.equal(data.phase,'waiting');assert.equal(data.processed,0);assert.ok(data.nextRetryAt);
 assert.ok(data.logs.some(x=>x.details?.category==='daily_browser_quota'));
 assert.equal(quotaDelay({category:'acquisition_rate',retryAfterSeconds:100},1,0),100000);
 await m.request('cancel');assert.equal(m.alarm(),null);
});
test('script reference error preserves checkpoint, records code and location, and closes session',async()=>{
 const m=mock([[null,422,[{code:2000,message:'ReferenceError: __name is not defined',detail:'Script location: line 3, column 15'}],{'cf-browser-session-id':'bad','cf-browser-target-id':'target'}]]);
 await m.request('start',{cci:'42300-42301',authorized:true});await m.job.alarm();
 const data=(await m.request('progress')).data;
 assert.equal(data.phase,'paused');assert.equal(data.processed,0);
 assert.ok(data.logs.some(x=>x.details?.identifier==='__name'&&x.details.locations[0].line===3));
 assert.deepEqual(m.closed,['bad']);assert.equal(m.alarm(),null);
});
test('expired remote session reacquires only after delay',async()=>{
 const m=mock([[{state:'selected'}],[null,410],[{state:'selected'}],[{state:'no_debts'}]]);
 await m.request('start',{cci:'42300',authorized:true});await m.job.alarm();await m.job.alarm();
 assert.ok(m.alarm()-Date.now()>24000);
 await m.job.alarm();await m.job.alarm();
 assert.equal((await m.request('report')).data.phase,'complete');
 assert.equal(m.calls.filter(x=>!x.sessionId).length,2);
});
