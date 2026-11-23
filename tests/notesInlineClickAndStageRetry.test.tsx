import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import React from 'react';
import {renderToStaticMarkup} from 'react-dom/server';
import {NoteCard} from '../src/components/NotesView';
import type {UserNote} from '../src/services/sharedNotes';

const sample:UserNote={
 id:'nota-001',visibility:'public',title:'Acompanhamento',content:'Texto breve',
 color:'#fde68a',updatedAt:'2026-11-16T16:00:00.000Z',updatedByName:'Responsável',
};
const short=renderToStaticMarkup(<NoteCard note={sample} onChange={()=>{}} onDelete={()=>{}}/>);
assert.ok(short.includes('aria-label="Conteúdo da nota"'),'Notas curtas já permitem edição imediata no texto');
assert.ok(short.includes('textarea'),'Notas curtas permitem digitação diretamente');

const longNote={...sample,content:'Anotação de conferência detalhada. '.repeat(50)};
assert.ok(longNote.content.length>1000);
const markup=renderToStaticMarkup(<NoteCard note={longNote} onChange={()=>{}} onDelete={()=>{}}/>);
assert.ok(markup.includes('aria-label="Clique para editar o conteúdo da nota"'),'O próprio texto abre a edição das notas longas');
assert.ok(markup.includes('Clique dentro da nota para editar'));
assert.ok(markup.includes('ft-note-continuation'),'As colunas visuais são preservadas em leitura');
assert.ok(!markup.includes('>Editar texto</button>'),'Não exigir botão separado para editar');
assert.ok(!markup.includes('<textarea'),'Notas longas começam em leitura e só entram em edição ao clicar');
const busy=renderToStaticMarkup(<NoteCard note={longNote} busy onChange={()=>{}} onDelete={()=>{}}/>);
assert.ok(busy.match(/<button[^>]*aria-label="Clique para editar o conteúdo da nota"[^>]*>/)?.[0].includes('disabled'),'Não abrir editor durante bloqueio de movimentação');

const source=readFileSync('src/components/NotesView.tsx','utf8');
assert.match(source,/onClick=\{\(\)=>setEditingLongNote\(true\)\}/,'Um único clique abre editor inline');
assert.match(source,/textarea\.focus\(\)/,'O foco é transferido automaticamente para o texto');
assert.match(source,/textarea\.setSelectionRange/,'O cursor fica dentro do conteúdo');
assert.match(source,/next\.timer=setTimeout\(\(\)=>flush\(id\),400\)/,'Auto-salvamento existente preservado');

const app=readFileSync('src/App.tsx','utf8');
const handler=app.slice(app.indexOf('const handleConfirmStageChange ='),app.indexOf('const handleConfirmTransfer ='));
assert.ok(handler.includes('await (processWriteQueues.current.get(stageTaskId)||Promise.resolve())'),'Aguardar gravação anterior da mesma tarefa');
assert.ok(handler.includes('const unsaved=pendingProcessWrites.current.get(stageTaskId);'),'Detectar edição realmente não confirmada');
assert.ok(handler.includes('saveSharedProcess(unsaved,true,currentUser.name,baseline,{recoverBeforeStageChange:true})'),'Reenviar edição pendente com conciliação Firestore');
assert.ok(handler.includes('pendingProcessBases.current.delete(stageTaskId)'),'Limpar referência após confirmação');
assert.ok(handler.includes('pendingProcessWrites.current.delete(stageTaskId)'),'Limpar bloqueio indevido após confirmação');
assert.ok(handler.includes('const task=JSON.parse(latestConfirmed) as ProcessTask;'),'Montar a etapa com a versão reconciliada');
assert.ok(handler.includes('task.currentStageId!==taskForStageChange.currentStageId'),'Impedir avanço sobre etapa modificada em outra sessão');
assert.ok(handler.includes('pendingProcessWrites.current.get(stageTaskId)!==unsaved'),'Não apagar edição nova que chegou durante a gravação');
assert.ok(handler.includes('Os dados digitados foram preservados.'),'Retornar erro real e preservar edição se Firestore falhar novamente');
assert.ok(!handler.includes('Outra edição deste processo ainda aguarda confirmação do Firestore.'),'Não manter bloqueio genérico após erro de escrita recuperável');
assert.ok(handler.includes('saveSharedProcess(updatedTask,true,currentUser.name,task)'),'Confirmar a nova etapa na transação seguinte à recuperação');
console.log('Notas: edição por clique e auto-salvamento mantidos. Etapas: reenvio de edição pendente sem descartar dados ou conflitos: OK.');
