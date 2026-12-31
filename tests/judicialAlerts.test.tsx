import React from 'react';
import {renderToStaticMarkup} from 'react-dom/server';
import assert from 'node:assert/strict';
import {pendingJudicial} from '../src/utils/judicialAlerts';
import {alertError,JudicialAlertSettings} from '../src/components/JudicialAlertSettings';
import type {ProcessTask} from '../src/types';
const base={category:'Acordo Jurídico',processNumber:'FT-1',currentStageId:'stage-2',
  agreementData:{netAmountToReceive:200,installmentsCount:2,firstDueDate:'2027-01-09',agreementReferenceType:'ACORDO JUDICIAL'}};
const check=(patch:object={})=>pendingJudicial({...base,...patch} as unknown as ProcessTask,undefined,new Date('2026-12-31T02:50:00Z'));
assert.match(renderToStaticMarkup(<JudicialAlertSettings/>),/Configurar alertas por e-mail/);
assert.deepEqual(check().map(r=>r.id),['applicant:1']);
assert.equal(check()[0].days,10);
assert.equal(check()[0].approved,false);
assert.equal(check({approvalEffectiveRegistration:{approvedAt:'2026-12-20T12:00:00Z'}})[0].approved,true);
for(const patch of [{isArchived:true},{currentStageId:'stage-12'},{currentStageId:'stage-11'},{category:'Distrato Bilateral'},
 {agreementData:{...base.agreementData,agreementReferenceType:'ACORDO EXTRAJUDICIAL'}}])assert.equal(check(patch).length,0);
const entry={sourceId:'applicant:1',status:'programado',processNumber:'   ',plannedDate:'2027-01-06'};
assert.equal(check({paymentEntries:[entry]})[0].days,7);
for(const patch of [{processNumber:'PG-1'},{status:'pago'},{status:'cancelado'}]){
 assert.deepEqual(check({paymentEntries:[{...entry,...patch}]}).map(r=>r.id),[]);
}
assert.equal(check({paymentProcessNumber:'PG-1',paymentDate:'2027-01-09'}).length,0);
assert.equal(check({agreementData:{...base.agreementData,installmentsCount:1},paymentProcessNumber:'PG-1'}).length,0);
assert.equal(check({agreementData:{...base.agreementData,lawyerFeesAmount:30,lawyerInstallmentsCount:1,lawyerFirstDueDate:'2027-01-09'},paymentEntries:[{...entry,processNumber:'PG-2'}]})[0].id,'lawyer:1');

assert.match(alertError({code:'permission-denied'}),/administrador/);
assert.match(alertError({code:'unauthenticated'}),/verificada/);
assert.match(renderToStaticMarkup(<JudicialAlertSettings/>),/instalarFlowtask/);

import {groupCandidates,candidates} from '../src/utils/judicialBatch';
const recipients={to:['a@example.org','b@example.org'],cc:[],bcc:[]};
const routes={10:recipients,7:{...recipients,to:recipients.to.slice().reverse()}};
const forDays=(n:number,manual=false)=>candidates('test'+n,{...base,agreementData:{...base.agreementData,
  firstDueDate:new Date(Date.parse('2027-01-02')+n*86400000).toISOString().slice(0,10)}} as unknown as ProcessTask,
  undefined,new Date('2027-01-02T12:00:00Z'),routes,manual);
assert.deepEqual([-3,0,1,10,25].flatMap(n=>forDays(n,true)).map(i=>i.row.days),[-3,0,1,10,25]);
const mixed=[...forDays(10),...forDays(7),...forDays(0),...forDays(11),...forDays(-1)];
assert.deepEqual(groupCandidates(mixed).map(g=>g.map(i=>i.row.days)),[[0,7,10]]);
const other=candidates('other',base as unknown as ProcessTask,undefined,new Date('2027-01-02T12:00:00Z'),{...routes,7:{...recipients,bcc:['private@example.org']}});
assert.equal(groupCandidates([...mixed,...other]).length,2);

import {testCandidates,type TestRange} from '../src/utils/judicialBatch';
import {JudicialRealTest} from '../src/components/JudicialRealTest';
const testPage=renderToStaticMarkup(<JudicialRealTest ready={true} queued={false} onQueued={()=>{}}/>);
assert.match(testPage,/Aprovados hoje/);
assert.match(testPage,/Sem máximo/);
const filter=(approval:TestRange['approval'],min:number|null,max:number|null,patch:object={})=>
  testCandidates('d',{...base,...patch} as unknown as ProcessTask,undefined,new Date('2026-12-20T22:00:00Z'),{min,max,approval});
const approvedToday={approvalEffectiveRegistration:{approvedAt:'2026-12-20T13:00:00Z'}};
assert.equal(filter('pending',20,20).length,1);
assert.equal(filter('all',null,19).length,0);
assert.equal(filter('today',0,null,approvedToday).length,1);
assert.equal(filter('today',0,null,{approvalEffectiveRegistration:{approvedAt:'2026-12-20T01:00:00Z'}}).length,0);
assert.equal(filter('approved',null,null).length,0);
assert.equal(filter('pending',null,null,approvedToday).length,0);
assert.equal(filter('all',0,null,{paymentEntries:[{...entry,processNumber:'PG-9'}]}).length,0);
assert.throws(()=>filter('all',30,20));

import {reviewReason,propertySummary} from '../src/utils/judicialBatch';
const review=(patch:object)=>reviewReason({...base,...patch} as unknown as ProcessTask);
assert.match(review({agreementData:undefined}),/pendentes/);
assert.match(review({isArchived:true}),/Arquivado/);
assert.equal(review({paymentProcessNumber:'PG-1'}),'');
assert.equal(review({paymentEntries:[{...entry,processNumber:'PG-2'}]}),'');
assert.ok(review({paymentEntries:[{...entry,processNumber:'PG-2',status:'cancelado'}]}));
assert.ok(review({paymentProcessNumber:'pendente'}));
assert.equal(propertySummary({...base,enterprise:'OB',loteamento:'Jardim',quadra:'QD 02',lote:'LT 07',agreementData:{sublote:'A'}} as unknown as ProcessTask),'OB • Jardim • Quadra 02 • Lote 07 • Sublote A');

import {confirmedKeys} from '../src/services/judicialGmail';
import {QueueConfirmation} from '../src/components/JudicialAlertSettings';
const instant=Date.parse('2026-12-31T02:55:00Z');
const cfg={sender:'demo@example.org',payload:'{}'};
const pulse={at:instant,email:cfg.sender,state:'Conectado',protocol:2,manualSelection:1,quota:10};
const request={mode:'manual',selected:true,today:'2026-12-30',config:cfg.payload,keys:['a','b']};
const queue={id:'manual-1',sender:cfg.sender,at:{toMillis:()=>instant},payload:JSON.stringify(request)};
assert.deepEqual(confirmedKeys(queue,cfg,pulse,instant),['a','b']);
for(const patch of [{id:'real-1'},{sender:'other@example.org'},{payload:'invalid'},{at:null},
  ...[{mode:'real-test'},{selected:false},{config:'changed'},{keys:[null]}].map(p=>({payload:JSON.stringify({...request,...p})}))])
  assert.deepEqual(confirmedKeys({...queue,...patch},cfg,pulse,instant),[]);
assert.deepEqual(confirmedKeys(queue,cfg,pulse,instant+300000),[]); // Virada do dia em Araguaína.
const earlier=instant-3600000;
const earlierQueue={...queue,at:{toMillis:()=>earlier}};
const earlierPulse={...pulse,at:earlier};
assert.deepEqual(confirmedKeys(earlierQueue,cfg,earlierPulse,earlier+899999),['a','b']);
assert.deepEqual(confirmedKeys(earlierQueue,cfg,earlierPulse,earlier+900000),[]);
assert.deepEqual(confirmedKeys(queue,cfg,{...pulse,state:'Desconectado'},instant),[]);
assert.equal(renderToStaticMarkup(<QueueConfirmation count={0}/>),'');
assert.match(renderToStaticMarkup(<QueueConfirmation count={2}/>),/checkbox.*checked.*Seleção confirmada e programada para envio/s);

import {scheduledPayload,scheduleTime} from '../src/services/judicialGmail';
import {ScheduledConfirmation} from '../src/components/JudicialAlertSettings';
const clock={frequency:'once',startDate:'2027-01-02',hour:21,minute:39,enabled:true,routes:{10:{to:'demo@example.org'}}};
const at=scheduleTime(clock);
assert.equal(at,Date.parse('2027-01-03T00:39:00Z'));
const id='f32be4fa-0101-45e2-bc12-783ed5355431',keys=['x'.repeat(43)];
const payload16=JSON.parse(scheduledPayload(clock,keys,id,at-60000));
assert.equal(payload16.frequency,'selected-once');
assert.deepEqual(payload16.schedule,{keys,id});
assert.throws(()=>scheduledPayload(clock,keys,id,at),/futuras/);
assert.throws(()=>scheduledPayload(clock,[],id,at-60000),/Selecione/);
assert.throws(()=>scheduledPayload(clock,[...keys,...keys],id,at-60000),/Selecione/);
assert.match(renderToStaticMarkup(<ScheduledConfirmation date={clock.startDate} time="21:39" count={1}/>),/checkbox.*checked.*02\/01\/2027 às 21:39/s);

import {scheduleBlock,retainSelected} from '../src/components/JudicialAlertSettings';
const health={ready:true,scheduledSelection:1,state:'Conectado',quota:100,protocol:2,pending:false,at:instant};
const checkButton=(patch:Partial<typeof health>,elapsed=0)=>scheduleBlock({...health,...patch},instant+3600000,instant,instant+elapsed);
assert.equal(checkButton({}),'');
assert.match(checkButton({scheduledSelection:0}),/Código.gs/);
assert.match(checkButton({ready:false}),/conexão recente/);
assert.match(checkButton({pending:true}),/fila/);
assert.match(checkButton({quota:0}),/esgotada/);
assert.match(checkButton({},300001),/consulta venceu/);
assert.match(checkButton({},3600000),/futuros/);
assert.deepEqual(retainSelected(['a','b'],[[{id:'c'}],[{id:'b'},{id:'a'}]]),['a','b']);
assert.deepEqual(retainSelected(['a','b'],[[{id:'c'},{id:'b'}]]),['b']);
assert.deepEqual(retainSelected(['a','b'],[]),[]);

import {inTenMinutes} from '../src/components/JudicialAlertSettings';
assert.deepEqual(inTenMinutes(Date.parse('2026-12-31T05:57:25-03:00')),{startDate:'2026-12-31',hour:6,minute:7});
assert.deepEqual(inTenMinutes(Date.parse('2026-12-31T23:54:00-03:00')),{startDate:'2027-01-01',hour:0,minute:4});

const mailWorkspace=renderToStaticMarkup(<JudicialAlertSettings workspace/>);
assert.match(mailWorkspace,/aria-label="Programação de e-mails"/);
assert.match(mailWorkspace,/aria-label="Seções da programação de e-mails"/);
for(const name of ['Programação','Mensagem e destinatários','Programados','Testes','Histórico','Conexão'])
  assert.ok(mailWorkspace.includes(name+'</button>'));
assert.equal((mailWorkspace.match(/aria-current="page"/g)||[]).length,1);
assert.doesNotMatch(renderToStaticMarkup(<JudicialAlertSettings/>),/Seções da programação de e-mails/);
