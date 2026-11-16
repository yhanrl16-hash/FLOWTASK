import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import React from 'react';
import {renderToStaticMarkup} from 'react-dom/server';
import {DashboardView} from '../src/components/DashboardView';
import {DASHBOARD_CARD_IDS} from '../src/utils/dashboardCardColors';
import {
 normalizeDashboardWindowLayout,setDashboardWindowPosition,
 sortedDashboardSiblings,moveDashboardWindowInGrid
} from '../src/utils/dashboardWindowLayout';

assert.deepEqual(normalizeDashboardWindowLayout(null),{});
assert.deepEqual(normalizeDashboardWindowLayout({
 'panel-chart':{x:120,y:-25,locked:true},
 'sla-near':{order:2,locked:false},
 'sla-due':{order:3.5,locked:false},
 'invalid key!':{order:0,locked:false}
}),{
 'panel-chart':{locked:true},
 'sla-near':{order:2,locked:false},
 'sla-due':{locked:false}
},'Coordenadas livres antigas são ignoradas, preservando o cadeado');
let layout=setDashboardWindowPosition({},'panel-chart',{locked:true});
assert.deepEqual(layout['panel-chart'],{locked:true});
assert.deepEqual(setDashboardWindowPosition(layout,'not valid!',{locked:false}),layout);
const siblings=['sla-on-time','sla-near','sla-due'];
assert.deepEqual(sortedDashboardSiblings(siblings,layout),siblings);
layout=moveDashboardWindowInGrid(layout,siblings,'sla-near',1);
assert.deepEqual(sortedDashboardSiblings(siblings,layout),['sla-on-time','sla-due','sla-near']);
assert.deepEqual(layout['sla-near'],{locked:false,order:2});
assert.deepEqual(layout['sla-due'],{locked:false,order:1});
layout=setDashboardWindowPosition(layout,'sla-due',{locked:true});
assert.strictEqual(moveDashboardWindowInGrid(layout,siblings,'sla-near',-1),layout,
 'Não atravessar vizinho bloqueado');
assert.strictEqual(moveDashboardWindowInGrid(layout,siblings,'sla-due',1),layout,
 'Não mover janela bloqueada');
assert.strictEqual(moveDashboardWindowInGrid(layout,siblings,'sla-on-time',-1),layout,
 'Não ultrapassar início do grupo');

const html=renderToStaticMarkup(<DashboardView tasks={[]} stages={[]} users={[]}
 now={new Date('2026-11-16T12:00:00.000Z')} currentUserId="admin"
 isDashboardAdmin onOpenTask={()=>{}} onNavigateToFilter={()=>{}}/>);
const ids=[...html.matchAll(/data-dashboard-window="([^"]+)"/g)].map(m=>m[1]);
assert.equal(ids.length,new Set(ids).size,'Cada janela possui identificador único');
for(const id of DASHBOARD_CARD_IDS)assert.ok(ids.includes(id),'Cartão sem movimentação: '+id);
for(const id of [
 'section-operational','section-sla','section-kpis','section-health',
 'section-categories-status','section-categories','section-status','section-risk-volume',
 'operational-heatmap','operational-stalled','operational-rework','attention','volume','productivity'
])assert.ok(ids.includes(id),'Grupo sem movimentação: '+id);
assert.doesNotMatch(html,/Exibir ícones de movimentação das janelas/,
 'A opção não deve ocupar espaço no conteúdo da Dashboard');
const nonAdmin=renderToStaticMarkup(<DashboardView tasks={[]} stages={[]} users={[]}
 now={new Date('2026-11-16T12:00:00.000Z')} onOpenTask={()=>{}} onNavigateToFilter={()=>{}}/>);
assert.doesNotMatch(nonAdmin,/Exibir ícones de movimentação das janelas/);

const manager=readFileSync('src/components/DashboardWindowLayout.tsx','utf8');
assert.match(manager,/createPortal/);
assert.match(manager,/ArrowUp/);
assert.match(manager,/ArrowDown/);
assert.match(manager,/moveDashboardWindowInGrid/);
assert.doesNotMatch(manager,/pointermove|translate=\x60|startDrag/,'Não permitir livre posicionamento');
assert.match(manager,/LockKeyhole/);
const rules=readFileSync('firestore.rules','utf8');
assert.match(rules,/match \/flowtaskSettings\/dashboardLayout \{\s*allow read: if active\(\);\s*allow create,update: if admin\(\)/);
const app=readFileSync('src/App.tsx','utf8');
assert.ok(app.includes("isDashboardAdmin={currentUser.role === 'Administrador'}"));
assert.match(app,/showMoveControls=\{dashboardMoveControls\}/,'O Dashboard recebe preferência externa controlada');
assert.match(app,/title="Configurações da Dashboard"/,'A configuração fica no painel da engrenagem');
assert.match(app,/checked=\{dashboardMoveControls\}/,'A configuração é um checkbox controlado');
assert.match(app,/setDashboardMoveControls\(event.target.checked\)/,'A configuração pode ser alterada');
assert.match(app,/dashboardSettingsOpen && currentView==='dashboard' && currentUser.role==='Administrador'/,
 'Somente o administrador pode editar os controles');
const heading=readFileSync('src/components/NavigationPageHeader.tsx','utf8');
assert.match(heading,/view==='dashboard'&&isAdmin&&onOpenDashboardSettings/,
 'A engrenagem só oferece a opção na Dashboard para administradores');

console.log('Dashboard: setas de subir/descer em grade, 27 cartões, cadeados, permissões e posições fixas OK.');
