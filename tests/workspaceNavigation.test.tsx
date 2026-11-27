import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import React from 'react';
import {renderToStaticMarkup} from 'react-dom/server';
import {Sidebar,getSidebarItems,workspaceItems,type NavView} from '../src/components/Sidebar';
import type {User} from '../src/types';

const user:User={
 id:'workspace-test',name:'Usuário de Teste',role:'Administrador',
 department:'Administração',email:'',avatar:'',
};
const render=(currentView:NavView,calendarTab:'calendar'|'notes'='calendar')=>
 renderToStaticMarkup(<Sidebar
  currentView={currentView} calendarTab={calendarTab}
  onSelectView={()=>{}} onSelectWorkspaceItem={()=>{}}
  currentUser={user} tasks={[]} now={new Date('2026-11-06T12:00:00.000Z')}
 />);

const buttonByLabel=(markup:string,label:string)=>{
 const matched=markup.match(new RegExp('<button\\b[^>]*aria-label="'+label+'"[^>]*>'));
 assert.ok(matched,'Botão de '+label+' precisa existir');
 return matched[0];
};
const calendar=render('calendar');
assert.match(calendar,/aria-label="Workspace"/);
assert.match(calendar,/aria-expanded="true"/);
assert.match(calendar,/role="group" aria-label="Ferramentas do Workspace"/);
assert.match(buttonByLabel(calendar,'Calendário'),/aria-current="page"/);
assert.doesNotMatch(buttonByLabel(calendar,'Notas'),/aria-current="page"/);
assert.equal((calendar.match(/aria-current="page"/g)||[]).length,1,'Somente uma ferramenta do Workspace deve estar ativa');
assert.ok(calendar.indexOf('aria-label="Workspace"')<calendar.indexOf('aria-label="Calendário"'));

const notes=render('calendar','notes');
assert.match(buttonByLabel(notes,'Notas'),/aria-current="page"/);
assert.doesNotMatch(buttonByLabel(notes,'Calendário'),/aria-current="page"/);
assert.equal((notes.match(/aria-current="page"/g)||[]).length,1);
for(const route of ['simulation','comment_generator','installment_maintenance'] as const){
 const markup=render(route);
 assert.match(buttonByLabel(markup,'Simulação'),/aria-current="page"/);
 assert.doesNotMatch(buttonByLabel(markup,'Calendário'),/aria-current="page"/);
 assert.doesNotMatch(buttonByLabel(markup,'Notas'),/aria-current="page"/);
 assert.equal((markup.match(/aria-label="Simulação"/g)||[]).length,1);
 assert.equal((markup.match(/aria-current="page"/g)||[]).length,1);
 assert.match(markup,/aria-expanded="true"/);
}
assert.ok(!getSidebarItems([]).some(item=>item.id==='simulation'),'Simulação não é item principal');
assert.deepEqual(workspaceItems.map(item=>item.id),['calendar','notes','simulation']);
const dashboard=render('dashboard');
assert.match(dashboard,/aria-expanded="false"/);
assert.doesNotMatch(dashboard,/role="group" aria-label="Ferramentas do Workspace"/);
assert.match(buttonByLabel(dashboard,'Dashboard'),/aria-current="page"/);

const source=readFileSync('src/components/Sidebar.tsx','utf8');
const app=readFileSync('src/App.tsx','utf8');
const css=readFileSync('src/index.css','utf8');
assert.match(source,/id: 'workspace',\s*label: 'Workspace'/);
assert.doesNotMatch(source,/label: 'Calendário e Notas'/);
assert.doesNotMatch(source,/id:'flowcharts'/,'Fluxogramas removidos do Workspace');
assert.doesNotMatch(calendar,/aria-label="Fluxogramas"/);
assert.ok(calendar.indexOf('aria-label="Calendário"')<calendar.indexOf('aria-label="Notas"'));
assert.match(source,/onSelectWorkspaceItem\(child\.id\)/);
assert.match(source,/setWorkspaceOpen\(open => !open\)/);
assert.match(source,/aria-controls="workspace-menu"/);
assert.match(app,/calendarTab=\{calendarTab\}/);
assert.match(app,/onSelectWorkspaceItem=\{item => \{/);
assert.match(app,/setCalendarTab\(item === 'notes' \? 'notes' : 'calendar'\)/);
assert.doesNotMatch(app,/setCurrentView\('flowcharts'\)/);
assert.match(app,/setCurrentView\('calendar'\)/);
assert.match(app,/if\(item==='simulation'\)\{setCurrentView\('simulation'\);return;\}/);
assert.match(app,/\['simulation','Simulação'\]/);
assert.match(app,/isSimulationView\(currentView\)&&<SimulationView/);
assert.match(app,/<NotesView uid=\{currentUser.id\} tasks=\{tasks\} stages=\{stages\}/,'Notas recebem os processos confirmados para gerar resumos bloqueados');
assert.match(app,/<CalendarView tasks=\{tasks\}/);
assert.doesNotMatch(app,/<FlowchartsView/);
assert.match(css,/ft-workspace-toggle\[data-active="true"\]/);
assert.match(css,/ft-workspace-child\[aria-current="page"\]/);
// A seleção deve destacar a fonte, sem criar uma caixa azul/ciano em torno das abas.
assert.match(source,/className=\{\x60ft-menu-label hidden truncate lg:inline/,'Itens da sidebar possuem etiqueta de texto própria');
assert.match(source,/className=\{\x60ft-workspace-label hidden truncate lg:inline/,'Cabeçalho Workspace possui etiqueta de texto própria');
assert.doesNotMatch(source,/bg-blue-700 text-white shadow-sm/,'Remover fundo preenchido da navegação lateral');
assert.doesNotMatch(source,/ring-1 ring-cyan-400\/50/,'Remover contorno da seleção do Workspace');
assert.doesNotMatch(source,/absolute inset-y-[^\x60]*bg-cyan-300/,'Remover faixa vertical de item selecionado');
assert.match(css,/Navegação minimalista: destacar apenas a fonte/);
assert.match(css,/nav button\[aria-current="page"\] \.ft-menu-label/);
assert.match(css,/\.ft-workspace-toggle\[data-active="true"\] \.ft-workspace-label/);
assert.match(css,/background:transparent !important/);
assert.match(css,/box-shadow:none !important/);
assert.match(css,/border:0 !important/);
assert.match(css,/Os ícones permanecem neutros: o destaque da seleção é apenas tipográfico/);

console.log('Workspace: Calendário e Notas agrupados; expansão, seleção única e navegação preservada OK.');
