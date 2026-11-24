import assert from 'node:assert/strict';
import React from 'react';
import {renderToStaticMarkup} from 'react-dom/server';
import {readFileSync} from 'node:fs';
import {ConferenceWorkClock} from '../src/components/ConferenceWorkClock';
import {
 addConferenceWorkTime,conferenceModeForTab,conferenceWorkStorageKey,
 formatConferenceWorkTime,isConferenceClockRunning,isConferenceStage,
 parseConferenceWorkTotals,summarizeReviewWork,
} from '../src/utils/conferenceWorkClock';

const conference={name:'Em Conferência'};
assert.equal(isConferenceStage(conference),true);
assert.equal(isConferenceStage({name:'CONFERÊNCIA'}),true);
assert.equal(isConferenceStage({name:'Aguardando Conferência'}),false);
assert.equal(isConferenceStage({name:'Aguardando Aprovação'}),false);
assert.equal(isConferenceStage({name:'Encaminhado para Conferência'}),false);
assert.equal(isConferenceStage(undefined),false);
assert.equal(conferenceModeForTab('admin'),'editing');
assert.equal(conferenceModeForTab('revisao'),'reviewing');
assert.equal(conferenceModeForTab('resumo'),null);
assert.equal(isConferenceClockRunning(conference,'revisao',true,true),true);
assert.equal(isConferenceClockRunning(conference,'admin',true,true),true);
assert.equal(isConferenceClockRunning(conference,'revisao',false,true),false);
assert.equal(isConferenceClockRunning(conference,'revisao',true,false),false);
assert.equal(isConferenceClockRunning(conference,'revisao',true,true,true),false);
assert.equal(isConferenceClockRunning(conference,'etapas',true,true),false);
assert.equal(isConferenceClockRunning({name:'Aguardando Conferência'},'revisao',true,true),false);

let totals={editingMs:0,reviewingMs:0};
totals=addConferenceWorkTime(totals,'editing',1525);
totals=addConferenceWorkTime(totals,'reviewing',2450);
totals=addConferenceWorkTime(totals,'editing',-200);
assert.deepEqual(totals,{editingMs:1525,reviewingMs:2450});
assert.equal(formatConferenceWorkTime(3601234),'01:00:01');
assert.equal(formatConferenceWorkTime(90061000),'25:01:01');
assert.deepEqual(parseConferenceWorkTotals('{"editingMs":1200,"reviewingMs":3400}'),{editingMs:1200,reviewingMs:3400});
assert.deepEqual(parseConferenceWorkTotals('{invalid'),{editingMs:0,reviewingMs:0});
assert.deepEqual(parseConferenceWorkTotals('{"editingMs":-5,"reviewingMs":"x"}'),{editingMs:0,reviewingMs:0});
assert.notEqual(
 conferenceWorkStorageKey('u','proc','conf','2026-11-23'),
 conferenceWorkStorageKey('u','proc','conf','2026-11-24'),
 'Nova passagem na mesma etapa não soma uma sessão anterior');
assert.notEqual(conferenceWorkStorageKey('u1','proc','conf'),conferenceWorkStorageKey('u2','proc','conf'),
 'Tempo isolado por usuário');
const html=renderToStaticMarkup(<ConferenceWorkClock
 processId="p1" stageId="s1" userId="u1" activeTab="revisao" stage={conference}/>);
assert.match(html,/Cronômetro de conferência/);
assert.match(html,/Editando:/);
assert.match(html,/Revisando:/);
assert.match(html,/Pausado/,'Sem foco confirmado no SSR não pode declarar atividade');
assert.equal(renderToStaticMarkup(<ConferenceWorkClock
 processId="p1" stageId="s1" userId="u1" activeTab="resumo" stage={conference}/>),'');
assert.equal(renderToStaticMarkup(<ConferenceWorkClock
 processId="p1" stageId="s1" userId="u1" activeTab="revisao" stage={{name:'Aguardando Conferência'}}/>),'');
assert.equal(renderToStaticMarkup(<ConferenceWorkClock
 processId="p1" stageId="s1" userId="u1" activeTab="revisao"
 stage={conference} workAllowed={false}/>),'',
 'Usuário sem permissão de edição não marca tempo');
const detail=readFileSync('src/components/ProcessDetailModal.tsx','utf8');
const app=readFileSync('src/App.tsx','utf8');
assert.match(detail,/<ConferenceWorkClock key=\{task\.id/,'O cronômetro acompanha o detalhe do processo');
assert.match(detail,/activeTab=\{visibleTab\}/,'A guia ativa governa o modo de contagem');
assert.match(detail,/workAllowed=\{canEditAdmin\}/,'A contagem exige permissão de edição');
assert.match(app,/clockCoveredByModal=\{Boolean\(taskForEdit\|\|taskForStageChange\|\|taskForTransfer\)\}/,
 'Sobreposição por edição, transferência ou etapa suspende a contagem');
console.log('Cronômetro da conferência: modo, visibilidade, foco, contagem e escopo por usuário/processo OK.');

const entries=new Map<string,string>([
 [conferenceWorkStorageKey('u','p1','conf','2026-11-23'),JSON.stringify({editingMs:90000,reviewingMs:60000})],
 [conferenceWorkStorageKey('u','p1','conf','2026-11-24'),JSON.stringify({editingMs:60000,reviewingMs:120000})],
 [conferenceWorkStorageKey('u','p2','conf','2026-11-24'),JSON.stringify({editingMs:0,reviewingMs:90000})],
 [conferenceWorkStorageKey('u','p3','conf','2026-11-24'),JSON.stringify({editingMs:50000,reviewingMs:0})],
 [conferenceWorkStorageKey('other','p1','conf','2026-11-24'),JSON.stringify({editingMs:0,reviewingMs:100000})],
]);
const storage={length:entries.size,key:(i:number)=>[...entries.keys()][i]??null,getItem:(key:string)=>entries.get(key)??null};
const summary=summarizeReviewWork(storage,'u',['p1','p2','p3']);
assert.equal(summary.averageMs,90000);
assert.equal(summary.averagePerProcessMs,135000);
assert.equal(summary.visits,3);
assert.equal(summary.processCount,2);
assert.equal(summary.totalMs,270000);
assert.equal(summarizeReviewWork(storage,'u',['p3']).averageMs,null);
assert.equal(summarizeReviewWork(storage,'u',['p2']).totalMs,90000);
