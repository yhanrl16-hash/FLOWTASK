import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import React from 'react';
import {renderToStaticMarkup} from 'react-dom/server';
import {
 DASHBOARD_CARD_COLORS_KEY,DASHBOARD_CARD_GROUPS,DASHBOARD_CARD_IDS,
 cleanDashboardCardColors,loadDashboardCardColors,saveDashboardCardColors,bestCardTextColor,
} from '../src/utils/dashboardCardColors';
import {DashboardCardColorEditor} from '../src/components/DashboardCardColorEditor';
import {DashboardView} from '../src/components/DashboardView';

const storage=new Map<string,string>();
Object.defineProperty(globalThis,'localStorage',{configurable:true,value:{
 getItem:(key:string)=>storage.get(key)||null,
 setItem:(key:string,value:string)=>{storage.set(key,value);},
 removeItem:(key:string)=>{storage.delete(key);},
}});
assert.equal(DASHBOARD_CARD_IDS.length,27);
assert.equal(new Set(DASHBOARD_CARD_IDS).size,27,'No card ID may be repeated');
assert.equal(DASHBOARD_CARD_GROUPS.length,6);
assert.deepEqual(loadDashboardCardColors(),{});
assert.deepEqual(cleanDashboardCardColors({'kpi-total':'#AABBCC',unknown:'#abcdef','sla-on-time':'red'}),{'kpi-total':'#AABBCC'});
assert.equal(bestCardTextColor('#ffffff'),'#101827');
assert.equal(bestCardTextColor('#000000'),'#ffffff');
assert.equal(bestCardTextColor('#fef08a'),'#101827');
assert.equal(bestCardTextColor('#111827'),'#ffffff');
saveDashboardCardColors({'kpi-total':'#224466','sla-on-time':'#ddffdd'});
assert.equal(storage.has(DASHBOARD_CARD_COLORS_KEY),true);
assert.deepEqual(loadDashboardCardColors(),{'kpi-total':'#224466','sla-on-time':'#ddffdd'});
storage.set(DASHBOARD_CARD_COLORS_KEY,'invalid-json');
assert.deepEqual(loadDashboardCardColors(),{});
storage.set(DASHBOARD_CARD_COLORS_KEY,'{"kpi-total":"not-hex","unknown":"#abcdef"}');
assert.deepEqual(loadDashboardCardColors(),{});
saveDashboardCardColors({'kpi-total':'#224466'});

const editor=renderToStaticMarkup(<DashboardCardColorEditor colors={{'kpi-total':'#224466'}}
 onChange={()=>{}} onClose={()=>{}}/>);
assert.match(editor,/Cores individuais das caixas/);
assert.equal((editor.match(/type="color"/g)||[]).length,27,'Must allow customizing every dashboard box');
assert.match(editor,/aria-label="Cor da caixa Processos cadastrados"/);
assert.match(editor,/aria-label="Cor da caixa Em Aprovação"/);
assert.match(editor,/aria-label="Cor da caixa Atraso &gt;48h"/);
assert.match(editor,/aria-label="Restaurar cor original da caixa Processos cadastrados"/);
assert.match(editor,/Restaurar todas as cores originais/);

const dashboard=renderToStaticMarkup(<DashboardView tasks={[]} stages={[]} users={[]}
 now={new Date('2026-11-06T12:00:00.000Z')} onOpenTask={()=>{}} onNavigateToFilter={()=>{}}/>);
assert.match(dashboard,/Editar cores das caixas/);
assert.match(dashboard,/--ft-dashboard-card-bg:#224466/,'Previously chosen color should render immediately after load');
assert.match(dashboard,/data-customized="true"/);
const source=readFileSync('src/components/DashboardView.tsx','utf8');
const css=readFileSync('src/index.css','utf8');
for(const id of DASHBOARD_CARD_IDS)assert.ok(source.includes(`cardColorProps('${id}')`)||source.includes(`id:'${id}' as const`),
  'Color is not connected to its dashboard card: '+id);
assert.match(source,/saveDashboardCardColors\(next\)/);
assert.match(css,/\.ft-dashboard-color-card\[data-customized="true"\]/);
assert.match(css,/--ft-dashboard-card-text/);
assert.match(css,/background-image:none !important/);
assert.match(css,/focus-visible/);
console.log('Cores do Dashboard: 27 caixas independentes, persistência local, restauração, contraste automático e renderização dos cartões OK.');

const {SlaSpeedometer,slaNeedlePosition,slaHealthLevel}=await import('../src/components/SlaSpeedometer');
assert.equal(slaNeedlePosition(100),0);
assert.equal(slaNeedlePosition(90),1/3);
assert.equal(slaNeedlePosition(70),2/3);
assert.equal(slaNeedlePosition(0),1);
assert.equal(slaHealthLevel(100),'Saudável');
assert.equal(slaHealthLevel(80),'Atenção');
assert.equal(slaHealthLevel(50),'Crítico');
const gauge=renderToStaticMarkup(<SlaSpeedometer percent={100}/>);
assert.match(gauge,/100% de SLA no prazo/);
for(const color of ['#34d399','#facc15','#f43f5e'])assert.ok(gauge.includes(color));
assert.match(gauge,/<circle cx="125" cy="110"/);
assert.doesNotMatch(renderToStaticMarkup(<SlaSpeedometer percent={null}/>),/<circle cx="125"/);
assert.match(readFileSync('src/components/OperationsCenter.tsx','utf8'),/<SlaSpeedometer className="ops-gauge" percent=\{health\?\.percent\}/);
