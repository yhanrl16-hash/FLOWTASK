import assert from 'node:assert/strict';
import React from 'react';
import {renderToStaticMarkup} from 'react-dom/server';
import {SystemApprovalNoteCard,buildUserNotesPrintHtml} from '../src/components/NotesView';
import type {ProcessTask,Stage} from '../src/types';
import {buildSystemCorrectionNote} from '../src/utils/systemCorrectionNote';

const stage={id:'correction',name:'Aguardando Correção',order:1} as Stage;
const now=new Date('2026-12-21T14:00:00Z');
const task={
 id:'synthetic',processNumber:'PROC-SYNTHETIC',clientId:'CLIENTE-TESTE',clientName:'Cliente sintético',
 category:'Distrato Unilateral',currentStageId:stage.id,archiveMedium:'fisico',
 priority:'normal',pendings:[{id:'pending',description:'Corrigir documento',notes:'Conferir assinatura',status:'pendente',assignee:'Equipe',createdAt:now.toISOString(),deadline:''}],
 comments:[],approvals:[],history:[],documents:[],customFields:{},
} as ProcessTask;
const note=buildSystemCorrectionNote([task],[stage],now);
const html=renderToStaticMarkup(<SystemApprovalNoteCard note={note}/>);
assert.match(html,/Nota automática bloqueada: Processos em correção/);
assert.match(html,/1 processo\(s\) nesta situação · 1 pendência\(s\) ativa\(s\)/);
assert.match(html,/Visualizar resumo numerado e pendências identificadas/);
assert.match(html,/Corrigir documento/);
assert.match(html,/Conferir assinatura/);
assert.match(html,/aria-label="Imprimir nota automática Processos em correção"/);
assert.doesNotMatch(html,/<textarea\b|<input\b|contenteditable|aria-label="Excluir/i);
assert.ok(!html.includes(' open=""')&&!html.includes(' open>'),'Nota começa recolhida');
const print=buildUserNotesPrintHtml([note],true);
assert.equal((print.match(/<article\b/g)||[]).length,1);
assert.match(print,/background-color:#fed7aa/);
assert.match(print,/PENDÊNCIAS IDENTIFICADAS/);
assert.match(print,/Conferir assinatura/);
console.log('Nota de correção: cartão recolhido, bloqueio para edição e impressão preservados.');
