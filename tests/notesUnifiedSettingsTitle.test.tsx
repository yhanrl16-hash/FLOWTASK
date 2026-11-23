import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import React from 'react';
import {renderToStaticMarkup} from 'react-dom/server';
import {NoteCard,SystemApprovalNoteCard} from '../src/components/NotesView';
import type {UserNote} from '../src/services/sharedNotes';
import type {SystemApprovalNote} from '../src/utils/systemApprovalNotes';

const note={
 id:'title-settings-test',title:'PENDÊNCIA NO FINANCEIRO VERIFICAR PENDÊNCIA NO FINANCEIRO',
 content:'Conferir o texto sem mover o conteúdo da nota.',
 color:'#fef08a',visibility:'public',priority:false,updatedAt:'',
} as UserNote;
const markup=renderToStaticMarkup(<NoteCard note={note} onChange={()=>{}} onDelete={()=>{}} onVisibilityChange={()=>{}}/>);

// Não renderizar a segunda camada de título (nem oculta, nem por animação).
assert.equal((markup.match(/aria-label="Título da nota"/g)||[]).length,1,
 'Somente o input original edita e mostra o título');
assert.doesNotMatch(markup,/ft-note-title-marquee|aria-hidden="true"[^>]*ft-note-title/,
 'Não há cópia sobreposta do título');
assert.ok(markup.includes('class="ft-note-title '),'Título permanece em negrito no input');
assert.ok(!markup.includes('text-transparent'),'Título não pode ficar invisível por classe Tailwind');

// Um único painel deve agrupar as ações, a visibilidade e a paleta.
assert.match(markup,/aria-label="Configurações da nota" title="Configurações da nota"/);
assert.match(markup,/ft-note-settings-panel/);
assert.match(markup,/<section[^>]*hidden=""/,'Configurações começam recolhidas');
const settings=markup.slice(markup.indexOf('ft-note-settings-panel'));
for(const action of ['Fixar nota como prioritária','Imprimir nota','Excluir nota',
 'Visibilidade da nota','ft-note-color-details']){
 assert.ok(settings.includes(action),'Configuração isolada no painel unificado: '+action);
}
assert.equal((markup.match(/ft-note-color-details/g)||[]).length,1,'Paleta não duplicada');
assert.equal((markup.match(/aria-label="Configurações da nota" title=/g)||[]).length,1,
 'Somente um botão abre as configurações');

const system: SystemApprovalNote={
 id:'system-approvals-ready',kind:'ready',systemGenerated:true,
 title:'PROCESSOS PRONTOS PARA APROVAÇÃO COM TÍTULO MUITO LONGO',
 count:1,content:'Teste de nota gerada',updatedAt:'',color:'#a7f3d0'
};
const systemMarkup=renderToStaticMarkup(<SystemApprovalNoteCard note={system}/>);
assert.equal((systemMarkup.match(/ft-note-title-static/g)||[]).length,1,
 'Nota automática move apenas o h3 original');
assert.equal((systemMarkup.match(/<h3\b/g)||[]).length,1);
assert.doesNotMatch(systemMarkup,/ft-note-title-marquee/);

const source=readFileSync('src/components/NotesView.tsx','utf8');
assert.match(source,/input\.scrollLeft=Math\.round/,'Input original recebe deslocamento próprio');
assert.match(source,/ctx\.measureText\(title/,'Medição sem segundo texto visível');
assert.match(source,/prefers-reduced-motion: reduce/,'Respeitar redução de animações');
const css=readFileSync('src/index.css','utf8');
const pan=css.slice(css.indexOf('@keyframes ft-note-title-pan'),css.indexOf('.ft-note-title-viewport:hover .ft-note-title-scrolling'));
assert.match(pan,/transform: translateX\(var\(--ft-title-travel\)\)/);
assert.doesNotMatch(pan,/translateY/,'Não deslocar o título para cima ou sobrepor');
assert.match(css,/\.ft-note-settings-panel\[hidden\]/);
console.log('Notas: painel único, título editável único e rolagem do próprio título; nota automática mantém h3 único.');
