import test from 'node:test';
import assert from 'node:assert/strict';
import worker, { FlowTributosJob } from '../worker/index.js';

test('retired API cannot start, continue or read a batch',async()=>{
 let forwarded=0;
 const env={ASSETS:{fetch:async()=>{forwarded++;return new Response('SPA');}}};
 for(const path of ['/api/flowtributos','/api/flowtributos/start','/api/flowtributos/progress','/api/flowtributos/report','/api/flowtributos/cancel']){
  const response=await worker.fetch(new Request('https://example.test'+path),env);
  assert.equal(response.status,410);
 }
 assert.equal(forwarded,0);
 assert.equal(await (await worker.fetch(new Request('https://example.test/workspace'),env)).text(),'SPA');
 assert.equal(forwarded,1);
});
test('old alarm is retired without removing stored reports',async()=>{
 const map=new Map([['meta',{phase:'waiting',sessionId:'old',targetId:'old',nextRetryAt:'future'}],['record:42300',{cci:'42300'}]]);
 let removed=0;
 const job=new FlowTributosJob({storage:{get:async key=>map.get(key),put:async(key,value)=>map.set(key,value),deleteAlarm:async()=>{removed++;}}});
 await job.alarm();
 assert.equal(map.get('meta').phase,'cancelled');
 assert.equal(map.get('meta').sessionId,null);
 assert.equal(map.get('meta').nextRetryAt,undefined);
 assert.deepEqual(map.get('record:42300'),{cci:'42300'});
 assert.equal(removed,1);
 assert.equal((await job.fetch()).status,410);
});
