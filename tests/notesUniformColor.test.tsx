import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import React from 'react';
import {renderToStaticMarkup} from 'react-dom/server';
import {NoteCard} from '../src/components/NotesView';

const storage=new Map<string,string>();
Object.defineProperty(globalThis,'localStorage',{configurable:true,value:{
 getItem:(key:string)=>storage.get(key)||null,
 setItem:(key:string,value:string)=>{storage.set(key,value);},
 removeItem:(key:string)=>{storage.delete(key);},
}});
storage.set('flowtask_calendar_notes_v1',JSON.stringify([{
 id:'note-color-test',title:'Nota de teste',content:'O fundo é uniforme',
 color:'#a7f3d0',updatedAt:'2026-11-08T12:00:00.000Z',
}]));
const markup=renderToStaticMarkup(<NoteCard note={{id:'note-color-test',title:'Nota de teste',content:'O fundo é uniforme',color:'#a7f3d0',updatedAt:'2026-11-08T12:00:00.000Z'}} onChange={()=>{}} onDelete={()=>{}}/>);
assert.match(markup,/class="ft-color-note[^"]+"/,'O cartão mantém uma cor única');
assert.match(markup,/--ft-note-color:#a7f3d0/,'A nota conserva a cor salva');
assert.match(markup,/ft-note-title/,'Título usa campo transparente dedicado');
assert.match(markup,/ft-note-content/,'Corpo usa campo transparente dedicado');
assert.match(markup,/ft-note-delete/,'Excluir não cria uma caixa com outra cor');
assert.match(markup,/Nota de teste/);
assert.match(markup,/O fundo é uniforme/);
assert.match(markup,/aria-label="Cor Verde" aria-pressed="true"/,'Cor escolhida permanece marcada');

const source=readFileSync('src/components/NotesView.tsx','utf8');
assert.doesNotMatch(source,/style=\{\{backgroundColor:validColor\(note.color\)/,
 'Título, textarea e lixeira não recebem cores de fundo independentes');
const css=readFileSync('src/index.css','utf8');
assert.match(css,/\.ft-color-note input\.ft-note-title/);
assert.match(css,/\.ft-color-note textarea\.ft-note-content/);
assert.match(css,/background:transparent !important;/);
assert.match(css,/background-color:transparent !important;/);
assert.match(css,/background-image:none !important;/);
assert.match(css,/color-scheme:light !important;/);
assert.match(css,/\.ft-color-note button\.ft-note-delete/);
assert.match(css,/\.ft-color-note textarea\.ft-note-content:focus-visible/);
console.log('Notas: título, corpo e lixeira transparentes sobre a cor única, seleção e salvamento mantidos.');
