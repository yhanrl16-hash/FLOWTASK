import assert from 'node:assert/strict';
import {distratoIptuSync} from '../src/utils/canonicalDistratoAllocation';
import type {ProcessTask} from '../src/types';
const task={category:'Distrato Unilateral',adminCancellationData:{iptuBaseValue:3600,iptuAdminRate:10,calculationDate:'2026-01-10',iptuYearDivisor:360}} as ProcessTask;
const before=JSON.stringify(task);
assert.deepEqual(distratoIptuSync(task,{}),{amount:110,source:'calculated',calculated:110,difference:0});
assert.equal(distratoIptuSync(task,{outstandingIptuAmount:90}).difference,20);
assert.equal(distratoIptuSync(task,{outstandingIptuAmount:90}).amount,90);
assert.equal(distratoIptuSync(task,{outstandingIptuAmount:110,outstandingIptuSource:'manual'}).difference,0);
assert.equal(distratoIptuSync(task,{outstandingIptuAmount:0,outstandingIptuSource:'manual'}).difference,110);
assert.equal(distratoIptuSync(task,{outstandingIptuAmount:70,outstandingIptuSource:'calculated'}).amount,110);
assert.equal(distratoIptuSync({category:task.category},{outstandingIptuAmount:90}).amount,90);
assert.equal(distratoIptuSync({category:task.category},{outstandingIptuAmount:110,outstandingIptuSource:'calculated'}).amount,0);
assert.equal(JSON.stringify(task),before);

const verified={...task,adminCancellationData:{...task.adminCancellationData!,saleDate:'2025-01-01'}};
assert.equal(distratoIptuSync(verified,{outstandingIptuAmount:90,outstandingIptuSource:'manual'}).amount,110);
assert.equal(distratoIptuSync(verified,{outstandingIptuAmount:90,outstandingIptuSource:'manual'}).source,'calculated');
