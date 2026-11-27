import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import React from 'react';
import {renderToStaticMarkup} from 'react-dom/server';
import {resolveNavigationHeading} from '../src/utils/navigationHeader';
import {NavigationPageHeader} from '../src/components/NavigationPageHeader';
import type {NavView} from '../src/components/Sidebar';

const mainViews:NavView[]=['dashboard','all_tasks','my_tasks','overdue','approvals','payments',
 'completed','archive','calendar','flowcharts','reports','simulation','audit','about','advanced_settings',
 'accounts','rules_config','stage_config','comment_generator','installment_maintenance','category:Financeiro%20%26%20Aprova%C3%A7%C3%A3o'];
for(const view of mainViews){
 const heading=resolveNavigationHeading(view);
 assert.ok(heading.section&&heading.title&&heading.description,'Todas as telas possuem localização: '+view);
 const markup=renderToStaticMarkup(<NavigationPageHeader view={view} calendarTab="calendar"
  simulationTab="comments" settingsTab="parameters" parameterSection="advanced"/>);
 assert.ok(markup.includes('aria-label="Localização atual no FLOWTASK"'));
 assert.ok(markup.includes('aria-label="Caminho de navegação"'));
 assert.ok(markup.includes('text-white'),'Cabeçalho mantém contraste no Glassy');
 assert.ok(markup.includes(heading.title.replace(/&/g,'&amp;')),'O título deve ser correspondente à aba: '+view);
 if(view==='dashboard')
  assert.ok(!markup.includes('ft-window-globe'),'Não mostrar globo pequeno no cabeçalho da Dashboard');
 else
  assert.ok(markup.includes('ft-window-globe'),'Globo das outras páginas deve permanecer: '+view);
}
assert.equal(resolveNavigationHeading('calendar',{calendarTab:'notes'}).title,'Notas');
assert.equal(resolveNavigationHeading('calendar',{calendarTab:'calendar'}).title,'Calendário');
assert.equal(resolveNavigationHeading('simulation',{simulationTab:'realtime'}).title,'Simulador em tempo real');
for(const route of ['simulation','comment_generator','installment_maintenance'] as const){
 const heading=resolveNavigationHeading(route);
 assert.equal(heading.section,'Workspace');assert.equal(heading.parent,'Simulação');
}
assert.equal(resolveNavigationHeading('simulation',{simulationTab:'installments'}).title,'Manutenção de parcelas');
assert.equal(resolveNavigationHeading('advanced_settings',{settingsTab:'parameters',parameterSection:'stages'}).title,'Etapas e fluxos');
assert.equal(resolveNavigationHeading('advanced_settings',{settingsTab:'appearance'}).title,'Aparência, contraste e cores');
assert.equal(resolveNavigationHeading('category:Financeiro%20%26%20Aprova%C3%A7%C3%A3o').title,'Financeiro & Aprovação');
const app=readFileSync('src/App.tsx','utf8');
const mainIndex=app.indexOf('<main className='),headerIndex=app.indexOf('<NavigationPageHeader view={currentView}'),contentIndex=app.indexOf("{currentView === 'calendar' &&");
assert.ok(mainIndex>=0&&headerIndex>mainIndex&&headerIndex<contentIndex,
 'O cabeçalho aparece acima do conteúdo de todas as abas.');
assert.equal(app.split('<NavigationPageHeader view={currentView}').length-1,1,
 'Um único cabeçalho global, sem componentes redundantes por tela.');
console.log('Cabeçalho global: navegação, subabas, categorias, contraste e cobertura OK.');
