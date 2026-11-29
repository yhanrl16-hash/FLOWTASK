import assert from 'node:assert/strict';
import type {ProcessTask,Stage} from '../src/types';
import {buildFlowIntelligence,buildFlowTimeline,buildAdvancedFlowAnalytics} from '../src/utils/flowIntelligence';
const now=new Date('2026-11-25T18:00:00-03:00');
const stage:Stage={id:'review',name:'Revisão',order:1,color:'',badgeBg:'',badgeText:''};
const final:Stage={...stage,id:'finished',name:'Concluído',order:2,isFinal:true};
const stages=[stage,final];
function task(id:string,changes:Partial<ProcessTask>={}):ProcessTask{
 return {id,taskName:'Teste '+id,processNumber:'TESTE-'+id,processType:'Distrato',category:'Distrato Bilateral',clientId:id,clientName:'Cliente sintético '+id,clientDoc:'',enterprise:'Obra '+id,loteamento:'Loteamento '+id,quadra:id,lote:id,companySpe:'SPE',currentAssignee:'Operador',assignedAt:'2026-11-20T12:00:00Z',department:'Teste',priority:'normal',openedAt:'2026-11-20T12:00:00Z',expectedEndAt:'',description:'',currentStageId:'review',currentStageStartedAt:'2026-11-24T12:00:00Z',currentStageDeadlineAt:'2026-12-01T12:00:00Z',isOverdueEver:false,timers:[],comments:[],pendings:[],documents:[],approvals:[],history:[],auditLogs:[],...changes};
}
const pending={id:'p',description:'Conferir documento',assignee:'Operador',createdAt:'2026-11-24T12:00:00Z',deadline:'2026-11-25T12:00:00Z',status:'pendente' as const};
const active=task('a',{pendings:[pending,{...pending,id:'resolved',status:'concluida'}],slaPause:{pausedAt:'2026-11-24T13:00:00Z',totalPausedMs:0}});
const archived=task('b',{isArchived:true,pendings:[pending]});
const closed=task('c',{currentStageId:'finished',pendings:[pending]});
const data=buildFlowIntelligence([active,archived,closed],stages,now);
assert.deepEqual(data.queue.map(row=>row.task.id),['a']);
assert.equal(data.risks.filter(r=>r.kind==='pending').length,1);
assert.equal(data.risks.some(r=>r.kind==='sla'||r.kind==='stalled'),false);
assert.equal(data.queue[0].projected,null);
assert.equal(buildFlowIntelligence([],stages,now).queue.length,0);
const historic=Array.from({length:5},(_,i)=>task('history-'+i,{currentStageId:'finished',openedAt:'2026-11-01T12:00:00Z',completionRegistration:{registeredAt:'2026-11-05T12:00:00Z',registeredBy:'Operador',registeredById:'u',stageId:'finished'}}));
const forecast=buildFlowIntelligence([active,...historic],stages,now).queue[0];
assert.equal(forecast.samples,5);
assert.equal(forecast.projected,Date.parse(active.openedAt)+4*86400000);
const decision={id:'decision',deciderName:'Aprovador',decision:'aprovado' as const,justification:'',decidedAt:'2026-11-24T15:00:00Z',stageName:'Aprovação'};
const approved=task('approved',{approvalForwardedAt:'2026-11-24T12:00:00Z',approvals:[decision],approvalEffectiveRegistration:{approvedAt:decision.decidedAt,registeredAt:decision.decidedAt,registeredBy:'Aprovador',registeredById:'u'}});
const analytics=buildAdvancedFlowAnalytics([approved,active,archived,closed],stages,now);
assert.equal(analytics.firstPass,1);
assert.equal(analytics.decisionSamples,1);
assert.equal(analytics.averageApprovalWait,3*3600000);
assert.deepEqual(analytics.pendingReasons,[['Conferir documento',1]]);
assert.equal(buildAdvancedFlowAnalytics([],stages,now).averageApprovalWait,null);
const timeline=buildFlowTimeline(approved,now);
assert.ok(timeline.some(row=>row.source==='Decisão'));
assert.ok(timeline.some(row=>row.source==='Aprovação efetiva'));
assert.ok(timeline.every(row=>Date.parse(row.at)<=now.getTime()));
console.log('Flow Intelligence: base real, exclusões, SLA pausado, amostras históricas e timeline verificáveis.');

// A ausência de expediente não impede riscos que independem do relógio.
const partial=buildFlowIntelligence([task('partial',{pendings:[pending],currentStageStartedAt:'2026-10-01T12:00:00Z'})],stages,now,48,false);
assert.equal(partial.queue.length,1);
assert.ok(partial.risks.some(r=>r.kind==='pending'));
assert.ok(!partial.risks.some(r=>r.kind==='sla'||r.kind==='stalled'));
assert.equal(buildAdvancedFlowAnalytics([approved],stages,now,false).averageApprovalWait,3*3600000);
