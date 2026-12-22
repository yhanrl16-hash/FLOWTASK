import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import React from 'react';
import {renderToStaticMarkup} from 'react-dom/server';
import {SystemCentralNote,SystemPendingCentralNote,buildUserNotesPrintHtml} from '../src/components/NotesView';
import {buildProcessStageNote} from '../src/utils/processStageNotes';
import {buildSystemPendingNote} from '../src/utils/systemPendingNote';
import {INITIAL_STAGES} from '../src/data/mockData';
import type {ProcessTask} from '../src/types';

const task={id:'placement-test',processNumber:'PROC-TESTE',clientId:'ID-TESTE',clientName:'Pessoa sintética',category:'Distrato Unilateral',priority:'normal',currentStageId:'stage-3',archiveMedium:'fisico',customFields:{'USR. CADASTRO':'Cadastro sintético'},pendings:[{id:'p',description:'Corrigir documento',status:'pendente',assignee:'Equipe',createdAt:'2026-12-21T14:00:00Z',deadline:''}],history:[],comments:[],approvals:[],documents:[]} as ProcessTask;
const app=readFileSync('src/App.tsx','utf8'),list=readFileSync('src/components/ProcessListView.tsx','utf8');
assert.doesNotMatch(app,/\brenderProcessNote\b|\bProcessNotesSplit\b|\bProcessStageNote\b|\bmetricsNote\b/,'Notas nunca renderizadas nas abas operacionais');
assert.doesNotMatch(list,/\bmetricsNote\b|\bProcessNotesSplit\b|ft-process-note-panel/,'Sem coluna reservada');
assert.match(app,/enableApprovalSummary=\{approvalTab==='pending'\}/,'Função oficial de encaminhamento preservada');
assert.match(app,/currentView==='calendar'&&\(calendarTab==='notes'\|\|workspaceIntegrated\).*<NotesView /);
const notes=readFileSync('src/components/NotesView.tsx','utf8');
assert.match(notes,/<SystemPendingCentralNote note=\{note\} filter=\{pendingDistratoFilter\}/);
assert.match(notes,/<SystemCentralNote note=\{note\} filter=\{workflowFilters\[note.kind\]\}/);
assert.match(notes,/!processDataReady\?<p role="status"/);
const conferenceTask={...task,id:'conference-test',currentStageId:'stage-2'};
const approvalTask={...task,id:'ready-test',currentStageId:'stage-5',customFields:{'CAMINHO DO PROCESSO':'PASTA SINTÉTICA','USR. CADASTRO':'Cadastro sintético'}};
const examples=[conferenceTask,task,approvalTask];
const systemNotes=(['conference','correction','ready','pendings'] as const).map(kind=>buildProcessStageNote(kind,examples,INITIAL_STAGES));
for(const note of systemNotes){
 const central=renderToStaticMarkup(<SystemCentralNote note={note} filter="all" onFilter={()=>{}}/>);
 assert.ok(central.includes(note.title));
 assert.match(central,/bloqueada para edição/);
 assert.match(central,/Imprimir nota automática/);
 assert.match(central,/Tipo de distrato da nota/);
 assert.match(central,/Todos os tipos/);
 assert.match(central,/Distrato Bilateral/);
 assert.doesNotMatch(central,/<textarea\b|contenteditable/);
 if(note.kind==='conference')assert.match(central,/USUÁRIO DE CADASTRO: Cadastro sintético/);
 if(note.kind==='correction'){
  assert.match(central,/Corrigir documento/);
  assert.match(central,/USUÁRIO DE CADASTRO: Cadastro sintético/);
 }
 if(note.kind==='ready'){
  assert.match(central,/CAMINHO: PASTA SINTÉTICA/);
  assert.doesNotMatch(central,/USUÁRIO DE CADASTRO:|PENDÊNCIAS IDENTIFICADAS/);
 }
}
const printed=buildUserNotesPrintHtml(systemNotes,true);
assert.match(printed,/Notas do FLOWTASK \(4\)/);
for(const note of systemNotes)assert.ok(printed.includes(note.title));
const pendingCard=renderToStaticMarkup(<SystemPendingCentralNote note={buildSystemPendingNote([task],INITIAL_STAGES)} filter="all" onFilter={()=>{}}/>);
assert.match(pendingCard,/data-system-note-kind="pendings"/);
assert.match(pendingCard,/Pendências de processos/);
assert.match(pendingCard,/Corrigir documento/);
assert.match(pendingCard,/Tipo de distrato da nota/);
assert.match(pendingCard,/Imprimir nota automática/);
assert.doesNotMatch(pendingCard,/<details[^>]*\sopen(?:\s|=|>)/);
assert.doesNotMatch(pendingCard,/<textarea\b|contenteditable/);
assert.ok(list.includes('<div className="ft-hub-metrics">'),'Indicadores operacionais preservados');
console.log('Notas somente no Workspace, quatro cartões, impressão, filtros e listas sem coluna de notas.');
