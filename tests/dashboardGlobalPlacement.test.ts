// Supersedes the global placement assertions from PR 637 at the user's request.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {groupedDashboardLayout,normalizeDashboardWindowLayout,moveDashboardWindowInGrid,sortedDashboardSiblings} from '../src/utils/dashboardWindowLayout';
const layout=groupedDashboardLayout(normalizeDashboardWindowLayout({a:{locked:false,order:9},b:{locked:false,groupOrder:1},c:{locked:true,groupOrder:2}}));
assert.deepEqual(sortedDashboardSiblings(['a','b','c'],layout),['a','b','c']);
const moved=moveDashboardWindowInGrid(layout,['a','b','c'],'a',1);
assert.deepEqual(sortedDashboardSiblings(['a','b','c'],moved),['b','a','c']);
assert.equal(moveDashboardWindowInGrid(moved,['a','b','c'],'c',-1),moved);
const src=readFileSync('src/components/DashboardWindowLayout.tsx','utf8');
assert.ok(src.includes('groupedDashboardLayout(next)'));
assert.ok(src.includes('panel.element.parentElement===element.parentElement'));
assert.ok(!src.includes('data-dashboard-global-grid'));
assert.ok(!src.includes('Mover diretamente ao início'));
assert.ok(src.includes('Desbloquear janelas'));
console.log('Native dashboard group ordering, locks and obsolete dimensions ignored.');
