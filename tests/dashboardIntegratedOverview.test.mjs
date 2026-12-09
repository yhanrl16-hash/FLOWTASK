import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const ops=readFileSync('src/components/OperationsCenter.tsx','utf8'),bands=readFileSync('src/components/DashboardOverviewBands.tsx','utf8'),app=readFileSync('src/App.tsx','utf8');
// The user explicitly replaced the previously integrated long page with a unique compact overview.
assert.equal((ops.match(/<DashboardView\b/g)||[]).length,1);
assert.doesNotMatch(ops,/section="integrated"/);
assert.ok(ops.includes("tab==='overview'&&<div")&&ops.includes("tab!=='overview'&&<section"));
for(const id of ['ops-base','ops-entries','ops-workflow','ops-gauge','ops-attention','ops-analytics','ops-finance'])assert.equal((ops+bands).split('data-dashboard-window="'+id+'"').length-1,1,id);
for(const id of ['ops-stage-volume','ops-priority'])assert.ok(!ops.includes('data-dashboard-window="'+id+'"'));
assert.ok(ops.includes("renderIntelligence('risk',tasks)")&&ops.includes("renderIntelligence('analytics',scope)")&&ops.includes("renderIntelligence('rules',tasks)"));
assert.equal((app.match(/<ReportsView\b/g)||[]).length,1);
assert.match(app,/reports=\{<ReportsView/);
assert.match(app,/onBulkStageAdvance=\{authorizeProcessAction\(currentUser,'approve'\)/);
assert.ok(app.includes("if(view==='reports')"));
assert.doesNotMatch(app,/reportsVisited/);
console.log('FlowCommand: seven unique windows, existing detailed modules and authorizations preserved.');
