import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import React from 'react';
import {renderToStaticMarkup} from 'react-dom/server';
import {NoteCard,noteLastEditLabel,buildUserNotesPrintHtml,sortNotes} from '../src/components/NotesView';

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
assert.match(markup,/aria-label="Imprimir nota"/,'Cada nota possui um botão de impressão individual');
assert.match(markup,/ft-note-print/,'Impressão não altera o fundo da nota');
assert.match(markup,/Nota de teste/);
assert.match(markup,/O fundo é uniforme/);
assert.match(markup,/aria-label="Cor Verde" aria-pressed="true"/,'Cor escolhida permanece marcada');
assert.match(markup,/<details class="ft-note-color-details/,'A paleta é uma guia recolhível dentro da nota');
assert.doesNotMatch(markup,/<details[^>]*\sopen(?:\s|=|>)/,'Paleta inicia recolhida');
assert.match(markup,/<summary[^>]*>.*?Cor da nota/,'O título da guia deve ser acessível');
assert.match(markup,/role="group" aria-label="Cores da nota"/,'As opções são agrupadas por acessibilidade');
assert.equal((markup.match(/aria-label="Cor [^"]+"/g)||[]).length,18,
 'As 18 cores continuam disponíveis ao expandir');
assert.match(markup,/Última alteração:/,'Autoria continua visível com a guia recolhida');


assert.match(markup,/resize-none overflow-hidden/,'Nota longa não fica presa à rolagem interna');
assert.match(markup,/rows="2"/,'Notas curtas usam altura inicial compacta sem impedir expansão');
const noteSource=readFileSync('src/components/NotesView.tsx','utf8');
assert.ok(noteSource.includes('ft-notes-mosaic'),'Notas devem usar organização em mosaico');
assert.ok(noteSource.includes('ft-notes-board'),'Notas são agrupadas dentro de um único quadro delimitado');
assert.ok(!noteSource.includes('flex min-h-52 flex-col'),'Notas não têm altura mínima fixa que deixe grandes vazios');
assert.ok(noteSource.includes("textarea.style.height='auto'"),'Crescimento automático recalcula altura');
assert.ok(noteSource.includes("textarea.scrollHeight+'px'"),'Altura segue o conteúdo real');
assert.ok(noteSource.includes("observer?.observe(textarea)"),'Redimensionamento das colunas recalcula altura');
const mosaicCss=readFileSync('src/index.css','utf8');
assert.ok(mosaicCss.includes('.ft-notes-mosaic {'),'Mosaico possui estilo próprio');
assert.match(mosaicCss,/grid-template-columns:repeat\(2,minmax\(0,1fr\)\)/);
assert.match(mosaicCss,/grid-auto-flow:row dense/);
assert.match(mosaicCss,/min-height:3rem/,'Notas pequenas podem ser compactas');
assert.match(mosaicCss,/overflow-wrap:anywhere/,'Textos longos quebram dentro do cartão');
assert.match(mosaicCss,/grid-template-columns:repeat\(3,minmax\(0,1fr\)\)/);
assert.match(noteSource,/observer.observe\(card\)/);
assert.match(mosaicCss,/max-height:none !important/,'Notas longas não devem ficar limitadas');
assert.match(mosaicCss,/overflow:hidden !important/,'Texto longo deve expandir sem rolagem interna');

const editedNote={id:'note-audit-test',title:'Nota',content:'Teste',
 color:'#fde68a',updatedAt:'2026-11-11T19:30:00.000Z',
 updatedById:'uid-real',updatedByName:'Maria Silva'};
const auditMarkup=renderToStaticMarkup(<NoteCard note={editedNote} onChange={()=>{}} onDelete={()=>{}}/>);
assert.ok(auditMarkup.includes('Última alteração: Maria Silva · 11/11/2026, 16:30'),
 'O cartão informa nome e data/hora no fuso da equipe');
assert.match(auditMarkup,/ft-note-last-edit/,'Metadados visíveis dentro da nota');
const oldNote={...editedNote,updatedById:undefined,updatedByName:undefined,updatedAt:''};
assert.match(noteLastEditLabel(oldNote),/Usuário não identificado · Data não confirmada/,
 'Nota legada sem metadados não recebe autor ou horário inventado');
const service=readFileSync('src/services/sharedNotes.ts','utf8');
assert.match(service,/updatedById:uid,updatedByName:actorName/,
 'Criação e edição gravam o autor autenticado');
assert.match(service,/updatedAt:serverTimestamp\(\)/,
 'O horário persistido deve vir do servidor');
const rules=readFileSync('firestore.rules','utf8');
assert.match(rules,/d\.updatedById==request\.auth\.uid && d\.updatedByName==member\(\)\.name/,
 'As regras impedem falsificar usuário de edição');
assert.match(rules,/request\.resource\.data\.updatedAt==request\.time/,
 'As regras exigem carimbo de tempo do servidor');


const priorityMarkup=renderToStaticMarkup(<NoteCard note={{...editedNote,priority:true}} onChange={()=>{}} onDelete={()=>{}}/>);
assert.match(priorityMarkup,/aria-label="Remover prioridade da nota"/,'Nota prioritária tem controle para desfixar');
assert.match(priorityMarkup,/aria-pressed="true"/,'Prioridade ativa é acessível');
assert.match(markup,/aria-label="Fixar nota como prioritária"/,'Nota comum permite ser fixada');
const orderedNotes=sortNotes([
 {...editedNote,id:'newer',priority:false,updatedAt:'2026-11-14T12:00:00.000Z'},
 {...editedNote,id:'pinned-old',priority:true,updatedAt:'2026-11-10T12:00:00.000Z'},
 {...editedNote,id:'pinned-new',priority:true,updatedAt:'2026-11-12T12:00:00.000Z'},
 {...editedNote,id:'legacy',priority:undefined,updatedAt:'2026-11-13T12:00:00.000Z'},
]);
assert.deepEqual(orderedNotes.map(note=>note.id),['pinned-new','pinned-old','newer','legacy'],
 'Notas prioritárias ficam primeiro, com data como segundo critério e legadas tratadas como comuns');
assert.match(service,/priority:note.priority===true/,'A prioridade é persistida na criação e na migração');
assert.ok(rules.includes("!('priority' in d) || d.priority is bool"),'Regra permite prioridade opcional, somente booleana');

const combinedPrint=buildUserNotesPrintHtml([
 {id:'one',title:'Primeira <nota>',content:'Linha 1\\nLinha 2',color:'#fde68a',updatedAt:'',updatedByName:undefined},
 {id:'two',title:'Segunda nota',content:'Texto & informação',color:'#a7f3d0',updatedAt:'2026-11-11T19:30:00.000Z',updatedByName:'Maria Silva'}
],true);
assert.ok(combinedPrint.includes('Notas do FLOWTASK (2)'),'Título e quantidade conferem');
assert.equal((combinedPrint.match(/<article /g)||[]).length,2,'Um documento contém todas as notas');
assert.ok(combinedPrint.indexOf('Primeira &lt;nota&gt;')<combinedPrint.indexOf('Segunda nota'),'Ordem atual preservada');
assert.match(combinedPrint,/Linha 1\\nLinha 2/,'Quebras de linha preservadas');
assert.match(combinedPrint,/Texto &amp; informação/,'Conteúdo escapado para impressão segura');
assert.match(combinedPrint,/background-color:#fde68a/);
assert.match(combinedPrint,/background-color:#a7f3d0/);
assert.match(combinedPrint,/Última alteração: Maria Silva/);
assert.match(combinedPrint,/break-inside:avoid/,'Notas pequenas não devem ser partidas entre páginas');
const singlePrint=buildUserNotesPrintHtml([{id:'one',title:'Nota',content:'Olá',color:'#fde68a',updatedAt:''}]);
assert.ok(!singlePrint.includes('Notas do FLOWTASK (1)'),'Impressão individual preservada');
const paletteService=readFileSync('src/services/sharedNotes.ts','utf8');
const paletteColors=[...paletteService.matchAll(/value:'(#[0-9a-f]{6})'/g)].map(match=>match[1]);
assert.equal(paletteColors.length,18,'Paleta deve oferecer 18 opções');
assert.equal(new Set(paletteColors).size,18,'Cores devem ser únicas');
for(const color of paletteColors){
 assert.ok(rules.includes(color),'Regras Firestore devem autorizar cada cor selecionável: '+color);
}
const sharedColorRule=rules.slice(rules.indexOf('function validSharedNote('),rules.indexOf('match /flowtaskSharedNotes'));
for(const color of paletteColors)assert.ok(sharedColorRule.includes(color),'Validação das notas compartilhadas precisa aceitar '+color);
const source=readFileSync('src/components/NotesView.tsx','utf8');
assert.match(source,/const colors=NOTE_COLORS/,'Usar uma paleta compartilhada entre interface e serviço');

assert.match(source,/aria-label="Imprimir todas as notas"/,'Botão de impressão em lote no cabeçalho');
assert.ok(source.includes('onClick={()=>printUserNotes(visiblePrintNotes,true)}'),'Botão imprime as notas manuais e os resumos automáticos visíveis');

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

// Protege a sintaxe estrutural das regras de notas compartilhadas.
const sharedNotesRule=rules.slice(rules.indexOf('match /flowtaskSharedNotes/{noteId}'));
assert.ok(sharedNotesRule.includes("noteId.matches('^[A-Za-z0-9_-]{1,100}$')"),
 'Identificador da nota mantém validação completa');
assert.equal(rules.split('match /{document=**}').length-1,1,
 'Deve haver exatamente uma regra deny-all final');
assert.ok(sharedNotesRule.includes('request.resource.data.updatedAt==request.time;'),
 'Criação deve encerrar corretamente sua expressão');
assert.ok(sharedNotesRule.includes('request.resource.data.updatedById==request.auth.uid'),
 'Atualização deve validar autoria no backend');
assert.ok(/\}\s*\}\s*$/.test(rules),
 'Regras devem terminar com dois fechamentos de escopo');

console.log('Notas: título, corpo e lixeira transparentes sobre a cor única, seleção e salvamento mantidos.');

const privateCard=renderToStaticMarkup(<NoteCard note={{...editedNote,visibility:'private'}} onChange={()=>{}} onDelete={()=>{}} onVisibilityChange={()=>{}}/>);
assert.match(privateCard,/<select aria-label="Visibilidade da nota" class="ft-light-input\b/);
assert.match(privateCard,/<option value="private" selected="">Privada · só eu<\/option>/);
assert.match(service,/collection\(accessDb,'flowtaskUserNotes',uid,'notes'\)/);
const move=service.slice(service.indexOf('export async function moveUserNote'),service.indexOf('export async function importLegacyNotesForUser'));
assert.match(move,/runTransaction\(accessDb/);
assert.match(move,/tx\.set\(destination,[\s\S]*tx\.delete\(source\)/);
const privateRules=rules.slice(rules.indexOf('match /flowtaskUserNotes/{uid}/notes/{noteId}'),rules.indexOf('function validSharedNote('));
for(const operation of ['get,list','create','update','delete']){
 assert.ok(privateRules.includes('allow '+operation+': if active() && uid==request.auth.uid'));
}

const longBody=Array.from({length:30},(_,index)=>'Linha '+index).join('\n');
const longCard=renderToStaticMarkup(<NoteCard note={{...editedNote,content:longBody}} onChange={()=>{}} onDelete={()=>{}}/>);
assert.match(longCard,/ft-note-long/);
assert.match(longCard,/ft-note-continuation/);
assert.match(longCard,/Linha 0[\s\S]*Linha 29/);
assert.match(longCard,/aria-label="Clique para editar o conteúdo da nota"/,'Clique no texto substitui o botão extra de edição');
assert.doesNotMatch(mosaicCss,/column-span:\s*all/);
assert.match(mosaicCss,/\.ft-note-tile-wide \{ grid-column:span 2;/);
assert.match(mosaicCss,/columns: 2 14rem/);
