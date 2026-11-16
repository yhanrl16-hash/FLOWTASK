import assert from 'node:assert/strict';
import {DEFAULT_DASHBOARD_GROUP_ORDER,normalizeDashboardGroupOrder,moveDashboardGroup} from '../src/utils/dashboardGroupOrder';
assert.deepEqual(DEFAULT_DASHBOARD_GROUP_ORDER,['categories','status']);
assert.deepEqual(normalizeDashboardGroupOrder(['status','categories']),['status','categories']);
assert.deepEqual(normalizeDashboardGroupOrder(['status']),['categories','status']);
assert.deepEqual(moveDashboardGroup(['categories','status'],'categories',1),['status','categories']);
assert.deepEqual(moveDashboardGroup(['status','categories'],'categories',1),['status','categories'],'Não ultrapassar o último grupo');
assert.deepEqual(moveDashboardGroup(['status','categories'],'status',-1),['status','categories'],'Não ultrapassar o primeiro grupo');
console.log('Ordem dos grupos do Dashboard: normalização, movimentação e limites OK.');
