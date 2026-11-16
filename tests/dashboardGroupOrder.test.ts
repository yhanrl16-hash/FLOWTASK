import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {DEFAULT_DASHBOARD_GROUP_ORDER,normalizeDashboardGroupOrder,moveDashboardGroup,loadDashboardGroupOrder,saveDashboardGroupOrder} from '../src/utils/dashboardGroupOrder';
assert.deepEqual(DEFAULT_DASHBOARD_GROUP_ORDER,['categories','status']);
assert.deepEqual(normalizeDashboardGroupOrder(['status','categories']),['status','categories']);
assert.deepEqual(normalizeDashboardGroupOrder(['status']),['categories','status']);
assert.deepEqual(moveDashboardGroup(['categories','status'],'categories',1),['status','categories']);
assert.deepEqual(moveDashboardGroup(['status','categories'],'categories',1),['status','categories'],'Não ultrapassar o último grupo');
assert.deepEqual(moveDashboardGroup(['status','categories'],'status',-1),['status','categories'],'Não ultrapassar o primeiro grupo');
const values=new Map<string,string>();
const originalWindow=(globalThis as any).window;
Object.defineProperty(globalThis,'window',{configurable:true,value:{localStorage:{
 getItem:(key:string)=>values.get(key)||null,
 setItem:(key:string,value:string)=>values.set(key,value)
}}});
try{
 saveDashboardGroupOrder('user-a',['status','categories']);
 assert.deepEqual(loadDashboardGroupOrder('user-a'),['status','categories']);
 assert.deepEqual(loadDashboardGroupOrder('user-b'),['categories','status'],'Preferências de usuários diferentes não se misturam');
}finally{
 if(originalWindow===undefined)delete (globalThis as any).window;
 else Object.defineProperty(globalThis,'window',{configurable:true,value:originalWindow});
}
const dashboard=readFileSync('src/components/DashboardView.tsx','utf8');
assert.ok(dashboard.indexOf('Controle de SLA (48 Horas por Etapa)')<dashboard.indexOf('ft-glass-kpis'),'O Controle de SLA permanece acima dos demais grupos');
assert.ok(dashboard.indexOf('Controle de SLA (48 Horas por Etapa)')<dashboard.indexOf('data-dashboard-group="categories"'));
assert.ok(dashboard.includes('data-dashboard-group="status"'));
console.log('Ordem dos grupos do Dashboard: SLA fixo no topo, preferência isolada por usuário, movimentação e limites OK.');
