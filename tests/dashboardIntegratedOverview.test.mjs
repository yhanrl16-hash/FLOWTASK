import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const ops=readFileSync('src/components/OperationsCenter.tsx','utf8'),bands=readFileSync('src/components/DashboardOverviewBands.tsx','utf8'),app=readFileSync('src/App.tsx','utf8');
// User explicitly requested every analysis on one page, without redundant tabs.
assert.equal((ops.match(/<DashboardView\b/g)||[]).length,1);
assert.doesNotMatch(ops,/section="integrated"/);
assert.ok(ops.includes('section="overviewSupplement"'));
assert.ok(!ops.includes('className="ops-tabs"')&&!ops.includes('setTab('));
assert.ok(ops.includes('title="Prioridades operacionais"')&&ops.includes('title="Analytics avançado"'));
assert.ok(bands.includes('<SlaSpeedometer percent={percent}'));
for(const id of ['ops-base','ops-entries','ops-approval-forwardings','ops-workflow','ops-gauge','ops-attention','ops-analytics','ops-finance'])assert.equal((ops+bands).split('data-dashboard-window="'+id+'"').length-1,1,id);
for(const id of ['ops-stage-volume','ops-priority'])assert.ok(!ops.includes('data-dashboard-window="'+id+'"'));
assert.ok(ops.includes("renderIntelligence('risk',periodTasks)")&&ops.includes("renderIntelligence('analytics',scope)")&&ops.includes("renderIntelligence('rules',tasks)"));
assert.equal((app.match(/<ReportsView\b/g)||[]).length,1);
assert.match(app,/reports=\{<ReportsView/);
assert.match(app,/onBulkStageAdvance=\{authorizeProcessAction\(currentUser,'approve'\)/);
assert.ok(app.includes("if(view==='reports')"));
assert.doesNotMatch(app,/reportsVisited/);
console.log('FlowCommand: consolidated overview, preserved detailed modules and authorizations.');
