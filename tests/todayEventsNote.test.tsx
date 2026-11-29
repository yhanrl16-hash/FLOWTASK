import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import React from 'react';
import {renderToStaticMarkup} from 'react-dom/server';
import {buildTodayEvents,TodayEventsNote,unlinkedGoogleEvents} from '../src/components/TodayEventsNote';
import type {ProcessTask} from '../src/types';

const day='2026-11-29';
const task={id:'test',processNumber:'TEST-1',clientName:'Cliente fictício'} as ProcessTask;
const manual=[{id:'m',title:'Reunião',date:day,time:'09:00',description:'',processId:'test'},{id:'old',title:'Ontem',date:'2026-11-28',time:'',description:'',processId:''}];
const google=[{id:'g',title:'Google',date:day,time:'10:00',description:'',url:''},{id:'linked',title:'Reunião',date:day,time:'09:00',description:'',url:'',manualId:'m'}];
assert.deepEqual(unlinkedGoogleEvents(manual,google).map(e=>e.id),['g']);
assert.equal(unlinkedGoogleEvents([],google).length,2);
assert.equal(unlinkedGoogleEvents(manual,[{...google[1],manualId:undefined}]).length,1); // identical text alone is not a link
assert.deepEqual(unlinkedGoogleEvents(manual,[{...google[1],date:'2026-12-01'}]),[]); // local record is authoritative while linked
const events=buildTodayEvents(day,[{id:'p',task,date:day,label:'Prazo',kind:'prazo'}],manual,google);
assert.deepEqual(events.map(e=>e.title),['Prazo','Reunião','Google']);
const render=(entries:typeof events)=>renderToStaticMarkup(<TodayEventsNote day={day} userId="test" events={entries} tasks={[task]} onOpenTask={()=>{}}/>);
assert.match(render(events),/Eventos de hoje/);
assert.match(render(events),/Fechar nota de eventos de hoje/);
assert.match(render(events),/29\/11\/2026/);
assert.match(render(events),/Abrir processo/);
assert.match(render(events),/fixed right-4 top-20/);
assert.match(render(events),/Recolher eventos/);
assert.match(render(events),/background-color:#111827/);
assert.equal(render([]),'');
const app=readFileSync('src/App.tsx','utf8');
assert.match(app,/<CalendarView tasks=\{tasks\} visible=\{currentView==='calendar'&&calendarTab==='calendar'\}/);
const calendar=readFileSync('src/components/CalendarView.tsx','utf8');
assert.ok(calendar.indexOf('<TodayEventsNote')<calendar.indexOf('hidden={!calendarVisible}'));
console.log('Nota global: eventos reais do dia, vínculo, deduplicação e ausência de eventos.');

assert.match(calendar,/settingsOpen=\{settingsOpen\}/);
assert.ok(calendar.indexOf('<GoogleCalendarConnection')<calendar.indexOf('hidden={!calendarVisible}'));

assert.match(calendar,/kind==='todos'\?unlinkedGoogleEvents\(manualEvents,googleEvents,all\):googleEvents/);
assert.match(calendar,/Sincronizado com Google Calendar/);
assert.match(readFileSync('src/index.css','utf8'),/\.ft-calendar-source-card[^\n]+color:#1e293b !important/);

// The Calendar refresh action lives in the page toolbar even when settings are closed.
const googleConnection=readFileSync('src/components/GoogleCalendarConnection.tsx','utf8');
assert.match(calendar,/refreshTarget=\{googleRefreshTarget\}/);
assert.match(calendar,/<div ref=\{setGoogleRefreshTarget\}/);
assert.match(googleConnection,/if\(!settingsOpen\)return refreshControl;/);
assert.match(googleConnection,/active&&refreshTarget\?createPortal/);
assert.doesNotMatch(googleConnection.slice(googleConnection.indexOf('const panel=')),/onClick=\{\(\)=>void refresh\(/);

assert.match(googleConnection,/const AUTO_REFRESH_MS=5\*60\*1000/);
assert.match(googleConnection,/window.setInterval\(check,AUTO_REFRESH_MS\)/);
assert.match(googleConnection,/window.addEventListener\('online',check\)/);
assert.match(googleConnection,/Última atualização:/);
assert.match(googleConnection,/setLastRefresh\(Date.now\(\)\);setConnectionError\(''\)/);
assert.match(googleConnection,/setConnectionError\(calendarError\(e\)\)/);
assert.doesNotMatch(googleConnection,/catch\(e\)\{if\(isCurrent\(\)\)\{onEvents\(\[\]\)/);

const processCopy={id:'google-process',title:'Prazo',date:day,time:'',description:'',url:'',processEventId:'p'};
assert.deepEqual(unlinkedGoogleEvents(manual,[processCopy],[{id:'p'}]),[]);
assert.equal(unlinkedGoogleEvents(manual,[processCopy],[]).length,1);
assert.equal(buildTodayEvents(day,[{id:'p',task,date:day,label:'Prazo',kind:'prazo'}],manual,[processCopy]).filter(e=>e.title==='Prazo').length,1);
assert.match(googleConnection,/flowtaskProcessEventId/);
assert.match(googleConnection,/processEnabled\?processEvents\.map/);
assert.match(googleConnection,/processGoogleId\(event.id\)/);
assert.match(googleConnection,/response.status===409/);
assert.match(calendar,/processEvents=\{processEvents\}/);
