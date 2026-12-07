// Supersedes the global grid assertions from PR 635 at the user's request.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {groupedDashboardLayout,normalizeDashboardWindowLayout,sortedDashboardSiblings} from '../src/utils/dashboardWindowLayout';
const old=normalizeDashboardWindowLayout({first:{locked:false,order:2,columns:12,rows:30},second:{locked:true,order:0,columns:6,rows:15}});
const restored=groupedDashboardLayout(old);
assert.deepEqual(restored,{first:{locked:false},second:{locked:true}});
assert.deepEqual(sortedDashboardSiblings(['first','second'],restored),['first','second']);
const css=readFileSync('src/components/OperationsCenter.css','utf8');
assert.ok(css.includes('DASHBOARD-CONTENT-HEIGHT'));
assert.ok(css.includes('align-items:start!important'));
assert.ok(css.includes('height:auto!important;min-height:0!important;align-self:start!important'));
assert.ok(css.includes('max-height:min(520px,72dvh);overflow:auto'));
assert.ok(!css.includes('data-dashboard-global-grid'));
const view=readFileSync('src/components/OperationsCenter.tsx','utf8');
assert.ok(view.includes('ops-mid-grid')&&view.includes('ops-bottom-grid'));
assert.ok(view.includes('ops-section-reports'));
console.log('Restored dashboard: native groups, natural heights, bounded scrolling.');
