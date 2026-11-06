import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import React from 'react';
import {renderToStaticMarkup} from 'react-dom/server';
import {Sidebar} from '../src/components/Sidebar';
import type {User} from '../src/types';

const user:User={
 id:'workspace-test',name:'Usuário de Teste',role:'Administrador',
 department:'Administração',email:'',avatar:'',
};
const render=(currentView:'calendar'|'flowcharts'|'dashboard',calendarTab:'calendar'|'notes'='calendar')=>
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
assert.doesNotMatch(buttonByLabel(calendar,'Fluxogramas'),/aria-current="page"/);
assert.equal((calendar.match(/aria-current="page"/g)||[]).length,1,'Somente uma ferramenta do Workspace deve estar ativa');
assert.ok(calendar.indexOf('aria-label="Workspace"')<calendar.indexOf('aria-label="Calendário"'));
assert.ok(calendar.indexOf('aria-label="Calendário"')<calendar.indexOf('aria-label="Fluxogramas"'));
assert.ok(calendar.indexOf('aria-label="Fluxogramas"')<calendar.indexOf('aria-label="Notas"'));

const notes=render('calendar','notes');
assert.match(buttonByLabel(notes,'Notas'),/aria-current="page"/);
assert.doesNotMatch(buttonByLabel(notes,'Calendário'),/aria-current="page"/);
assert.doesNotMatch(buttonByLabel(notes,'Fluxogramas'),/aria-current="page"/);
assert.equal((notes.match(/aria-current="page"/g)||[]).length,1);
const flowcharts=render('flowcharts','notes');
assert.match(buttonByLabel(flowcharts,'Fluxogramas'),/aria-current="page"/);
assert.doesNotMatch(buttonByLabel(flowcharts,'Notas'),/aria-current="page"/);
const dashboard=render('dashboard');
assert.match(dashboard,/aria-expanded="false"/);
assert.doesNotMatch(dashboard,/role="group" aria-label="Ferramentas do Workspace"/);
assert.match(buttonByLabel(dashboard,'Dashboard'),/aria-current="page"/);

const source=readFileSync('src/components/Sidebar.tsx','utf8');
const app=readFileSync('src/App.tsx','utf8');
const css=readFileSync('src/index.css','utf8');
assert.match(source,/id: 'workspace',\s*label: 'Workspace'/);
assert.doesNotMatch(source,/label: 'Calendário e Notas'/);
assert.equal((source.match(/id:'flowcharts'/g)||[]).length,1,'Fluxogramas devem existir apenas no Workspace');
assert.match(source,/onSelectWorkspaceItem\(child\.id\)/);
assert.match(source,/setWorkspaceOpen\(open => !open\)/);
assert.match(source,/aria-controls="workspace-menu"/);
assert.match(app,/calendarTab=\{calendarTab\}/);
assert.match(app,/onSelectWorkspaceItem=\{item => \{/);
assert.match(app,/setCalendarTab\(item === 'notes' \? 'notes' : 'calendar'\)/);
assert.match(app,/setCurrentView\('flowcharts'\)/);
assert.match(app,/setCurrentView\('calendar'\)/);
assert.match(app,/<NotesView\/>/);
assert.match(app,/<CalendarView tasks=\{tasks\}/);
assert.match(app,/<FlowchartsView tasks=\{tasks\}/);
assert.match(css,/ft-workspace-toggle\[data-active="true"\]/);
assert.match(css,/ft-workspace-child\[aria-current="page"\]/);
console.log('Workspace: Calendário, Fluxogramas e Notas agrupados; expansão, seleção única e navegação preservada OK.');
