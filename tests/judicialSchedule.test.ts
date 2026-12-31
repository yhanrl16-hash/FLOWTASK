import assert from 'node:assert/strict';
import {futureWindows,projectSchedule} from '../src/utils/judicialSchedule';
const route={to:['a','b'],cc:[],bcc:[]};
const plan={frequency:'daily',hour:9,minute:5,startDate:'',routes:{10:route,7:{...route,to:['b','a']},1:{...route,cc:['c']}}};
function item(id:string,date:string){
  return {name:id,number:id,client:id,property:id,id,row:{date,id,parcel:'1/2',purpose:'IPTU'}};
}
const a=item('a','2031-01-11'),b=item('b','2031-01-08');
const hash=async (k:unknown)=>JSON.stringify(k);
const project=(cfg:Parameters<typeof projectSchedule>[0],reserved:string[]=[],today='2026-12-31')=>
  projectSchedule(cfg,[a,b],today,hash,async ids=>new Set(ids.filter(k=>reserved.includes(k))));
const result=await project(plan);
assert.equal(result.time,'09:05');
assert.deepEqual(result.batches.map(b=>[b.date,b.items.length]),[
  ['2030-12-29',1],['2031-01-01',2],['2031-01-04',1],['2031-01-07',1],['2031-01-10',1]
]);
const late=await project(plan,[],'2031-01-04');
assert.deepEqual(late.batches.flatMap(b=>b.items.map(i=>[i.item.id,i.day])),[['a',7],['b',10],['b',1],['a',1]]);
const once={...plan,frequency:'once',startDate:'2031-01-01'};
assert.equal((await project(once)).batches.length,1);
assert.equal((await project(once,[], '2031-01-02')).expired,true);
assert.equal((await project(once,[await hash(['a','a',a.row.date,10])])).batches[0].items.length,1);
const selected={...once,frequency:'selected-once',startDate:'2027-01-01',schedule:{id:'x',keys:['a','stale']}};
const manual=await project(selected);
assert.equal(manual.missing,1);
assert.equal(manual.batches[0].items.length,1);
assert.equal((await project(selected,['scheduled-x'])).completed,true);
assert.equal((await project(selected,['scheduled-x-'+await hash(JSON.stringify([route.to,[],[]]))])).batches.length,0);
assert.equal((await project({...plan,startDate:'2031-01-12'})).batches.length,0);

// A lista de previsões antecede a elegibilidade e não cria um envio.
const windows=futureWindows([a,b],'2030-12-28',[]);
assert.deepEqual(windows.map(w=>[w.item.id,w.start,w.waitDays,w.sendDate]),[
  ['b','2030-12-29',1,undefined],['a','2031-01-01',4,undefined]
]);
assert.equal(futureWindows([b],'2030-12-29',[]).length,0);
assert.equal(futureWindows([a],'2030-12-28',result.batches)[0].sendDate,'2031-01-01');
const delayed=await project({...plan,startDate:'2031-01-03'});
assert.equal(futureWindows([a],'2030-12-28',delayed.batches)[0].sendDate,'2031-01-03');
assert.equal(futureWindows([a,b],'2026-12-31',manual.batches)[0].sendDate,undefined);
assert.equal(futureWindows([a,b],'2026-12-31',manual.batches)[1].sendDate,'2027-01-01');
assert.equal(futureWindows([item('leap','2028-03-10')],'2028-02-28',[])[0].start,'2028-02-29');
