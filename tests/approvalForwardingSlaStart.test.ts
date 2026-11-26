import assert from 'node:assert/strict';
import type {ProcessTask,Stage} from '../src/types';
import {calculateProcessSLA,isTaskSlaExempt} from '../src/utils/sla';
import {synchronizeApprovalForwardingPending} from '../src/utils/approvalForwardingPending';

const stages=[{id:'approval',name:'Aguardando Aprovação',order:2,isApprovalStage:true}] as Stage[];
const task={currentStageId:'approval',currentStageStartedAt:'2026-11-05T12:00:00Z',approvals:[],pendings:[]} as unknown as ProcessTask;
const now=new Date('2026-11-24T18:00:00.000Z');
assert.equal(isTaskSlaExempt(task,stages),true);
assert.equal(calculateProcessSLA(task,stages,now).isOverdue,false);
assert.equal(calculateProcessSLA(task,stages,now).elapsedMs,0);
const sent=synchronizeApprovalForwardingPending({...task,approvalForwardedAt:'2026-11-24T17:36:00.000Z'},stages,now.toISOString(),task);
assert.equal(sent.currentStageStartedAt,task.currentStageStartedAt);
assert.equal(isTaskSlaExempt(sent,stages),false);
assert.ok(calculateProcessSLA(sent,stages,now).elapsedMs<3600000);
assert.ok(Date.parse(sent.currentStageDeadlineAt)>now.valueOf());
const removed=synchronizeApprovalForwardingPending({...sent,approvalForwardedAt:undefined},stages,now.toISOString(),sent);
assert.equal(calculateProcessSLA(removed,stages,now).elapsedMs,0);
assert.equal(removed.currentStageDeadlineAt,'');
