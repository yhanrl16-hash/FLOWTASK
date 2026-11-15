import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import React from 'react';
import {renderToStaticMarkup} from 'react-dom/server';
import {contextualSettingsForView} from '../src/utils/contextualSettings';
import {visibleParameterSections} from '../src/components/ConfigurationParametersView';
import {NavigationPageHeader} from '../src/components/NavigationPageHeader';

const all=new Set(visibleParameterSections(true).map(s=>s.id));
for(const view of ['dashboard','calendar','flowcharts','all_tasks','payments','approvals','archive','simulation','audit','about','my_tasks','category:Distratos'] as const){
 const categories=contextualSettingsForView(view);
 assert.ok(categories.length>0,`Missing categories for ${view}`);
 assert.equal(categories.length,new Set(categories).size,'No duplicate categories');
 assert.ok(categories.every(id=>all.has(id)),`Unknown editor in ${view}`);
}
assert.deepEqual(contextualSettingsForView('dashboard',{dashboardTab:'reports'}),['report_templates','preferences','appearance']);
assert.deepEqual(contextualSettingsForView('calendar',{calendarTab:'notes'}),['advanced','preferences']);
assert.ok(contextualSettingsForView('payments').includes('rules'));
assert.ok(contextualSettingsForView('flowcharts').includes('stages'));
assert.deepEqual(contextualSettingsForView('advanced_settings'),[]);
const markup=renderToStaticMarkup(<NavigationPageHeader view="all_tasks" calendarTab="calendar" simulationTab="comments"
 settingsTab="parameters" parameterSection="advanced" isAdmin={false} onOpenSettings={()=>{}}/>);
assert.match(markup,/Configurações da aba Todos os processos/,'Gear must be visible on process page');
assert.match(markup,/aria-expanded="false"/);
const source=readFileSync('src/App.tsx','utf8');
assert.match(source,/onOpenSettings=\{\(section\)=>\{/,'Gear must use the canonical route');
assert.match(source,/setParameterSection\(section\)/,'Correct category must reach original editor');
assert.match(source,/setInlineSettingsOpen\(true\)/,'Gear opens an inline drawer instead of navigating away');
assert.match(source,/<ContextualSettingsDrawer/,'Settings editor must appear without losing the current tab');
assert.doesNotMatch(source.split('onOpenSettings={(section)=>{')[1]?.split('}}/>')[0]||'',/setCurrentView\(/,
 'The gear must never redirect away from the operational tab');
const header=readFileSync('src/components/NavigationPageHeader.tsx','utf8');
assert.match(header,/visibleParameterSections\(isAdmin\)/,'Admin-only settings must be filtered from the menu');
assert.match(header,/role="menu"/,'Gear should be semantically accessible');
assert.match(header,/onOpenSettings\(section\.id\)/,'Each menu entry opens the same source editor');
console.log('Configurações contextuais: categorias, permissões visuais, acesso canônico e retorno OK.');
