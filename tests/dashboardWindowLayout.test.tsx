import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import React from 'react';
import {renderToStaticMarkup} from 'react-dom/server';
import {DashboardView} from '../src/components/DashboardView';
import {DASHBOARD_CARD_IDS} from '../src/utils/dashboardCardColors';
import {normalizeDashboardWindowLayout,setDashboardWindowPosition} from '../src/utils/dashboardWindowLayout';

assert.deepEqual(normalizeDashboardWindowLayout(null),{});
assert.deepEqual(normalizeDashboardWindowLayout({
  'panel-chart':{x:120.4,y:-25.6,locked:true},
  invalid:{x:Infinity,y:0,locked:false},
  '__proto__':{x:0,y:0,locked:false}
}),{'panel-chart':{x:120,y:-26,locked:true}});
let layout=setDashboardWindowPosition({},'panel-chart',{x:450,y:120});
assert.deepEqual(layout['panel-chart'],{x:450,y:120,locked:false});
layout=setDashboardWindowPosition(layout,'panel-chart',{locked:true});
assert.deepEqual(layout['panel-chart'],{x:450,y:120,locked:true},'Bloquear não perde a posição');
layout=setDashboardWindowPosition(layout,'panel-chart',{x:100000,y:-100000});
assert.equal(layout['panel-chart'].x,6000);
assert.equal(layout['panel-chart'].y,-6000);
assert.deepEqual(setDashboardWindowPosition(layout,'not valid!',{x:2}),layout);

const content=renderToStaticMarkup(<DashboardView tasks={[]} stages={[]} users={[]}
  now={new Date('2026-11-16T12:00:00.000Z')} currentUserId="admin"
  isDashboardAdmin onOpenTask={()=>{}} onNavigateToFilter={()=>{}}/>);
const ids=[...content.matchAll(/data-dashboard-window="([^"]+)"/g)].map(m=>m[1]);
assert.equal(ids.length,new Set(ids).size,'Cada janela tem identificador único');
for(const id of DASHBOARD_CARD_IDS)assert.ok(ids.includes(id),'Cartão não movível: '+id);
for(const id of ['operational-heatmap','operational-stalled','operational-rework','attention','volume','productivity'])
 assert.ok(ids.includes(id),'Painel adicional não movível: '+id);
assert.ok(content.includes('Exibir ícones de movimentação das janelas'));
const nonAdmin=renderToStaticMarkup(<DashboardView tasks={[]} stages={[]} users={[]}
  now={new Date('2026-11-16T12:00:00.000Z')} onOpenTask={()=>{}} onNavigateToFilter={()=>{}}/>);
assert.ok(!nonAdmin.includes('Exibir ícones de movimentação das janelas'));
const manager=readFileSync('src/components/DashboardWindowLayout.tsx','utf8');
assert.match(manager,/createPortal/);
assert.match(manager,/pointermove/);
assert.match(manager,/setDashboardWindowPosition/);
assert.match(manager,/LockKeyhole/);
assert.match(manager,/isAdmin/);
const rules=readFileSync('firestore.rules','utf8');
assert.match(rules,/match \/flowtaskSettings\/dashboardLayout \{\s*allow read: if active\(\);\s*allow create,update: if admin\(\)/);
const app=readFileSync('src/App.tsx','utf8');
assert.ok(app.includes("isDashboardAdmin={currentUser.role === 'Administrador'}"),'A permissão deve vir do perfil autenticado');
console.log('Dashboard: todas as 27 caixas e painéis extras movíveis, cadeados, autorização e layout compartilhado OK.');
