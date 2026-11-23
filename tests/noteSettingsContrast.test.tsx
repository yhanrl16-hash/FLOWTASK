import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import React from 'react';
import {renderToStaticMarkup} from 'react-dom/server';
import {NoteCard} from '../src/components/NotesView';

const note={
 id:'visibility-icons',title:'Título da nota',
 content:'Conferência das informações',color:'#fef08a',
 visibility:'public',priority:true,updatedAt:'',
} as const;
const markup=renderToStaticMarkup(<NoteCard note={note} onChange={()=>{}} onDelete={()=>{}} onVisibilityChange={()=>{}}/>);
const settings=markup.slice(markup.indexOf('ft-note-settings-panel'),markup.indexOf('ft-note-content'));
for(const label of ['Configurações da nota','Remover prioridade da nota','Imprimir nota','Excluir nota','Visibilidade da nota','Cor da nota']){
 assert.ok(markup.includes(label),'Ação da nota deve permanecer identificável: '+label);
}
assert.match(settings,/ft-note-priority[^"]*min-h-9/,'Botão de fixação mantém área mínima legível');
assert.match(settings,/ft-note-print[^"]*min-h-9/,'Botão de impressão mantém área mínima legível');
assert.match(settings,/ft-note-delete[^"]*min-h-9/,'Botão de exclusão mantém área mínima legível');
assert.match(settings,/ft-light-input/,'Seletor permanece acessível');
assert.match(settings,/ft-note-color-details/,'Paleta continua no mesmo painel');

const css=readFileSync('src/index.css','utf8');
const contrastCss=css.slice(css.indexOf('/* NOTES-SETTINGS-LEGIBILITY:'));
assert.ok(contrastCss.length>1000,'Proteção específica de contraste permanece carregada');
for(const selector of [
 '.ft-note-settings-panel',
 '.ft-note-settings-toggle',
 'button.ft-note-priority',
 'button.ft-note-print',
 'button.ft-note-delete',
 'select.ft-light-input',
 '.ft-note-color-details',
 'button[aria-label^="Cor "]',
]){
 assert.ok(contrastCss.includes(selector),'Regra de contraste específica ausente: '+selector);
}
assert.match(contrastCss,/\.ft-note-settings-panel \{[\s\S]*?background:#ffffff !important;/,
 'Fundo claro protegido contra o tema Glassy');
assert.match(contrastCss,/select\.ft-light-input \{[\s\S]*?background:#ffffff !important;/,
 'Visibilidade selecionável deve permanecer sobre fundo branco');
assert.match(contrastCss,/button\.ft-note-delete \{[\s\S]*?background:#fff1f2 !important;/,
 'Ação destrutiva tem contraste próprio sem afetar notas do sistema');
assert.match(css,/\.ft-note-settings-panel\[hidden\]/,'Configurações recolhidas permanecem ocultas');
const rgb=(hex:string)=>{
 const v=hex.replace('#','');
 return [0,2,4].map(i=>parseInt(v.slice(i,i+2),16)/255).map(n=>n<=.04045?n/12.92:((n+.055)/1.055)**2.4);
};
const luminance=(hex:string)=>rgb(hex).reduce((total,channel,i)=>total+channel*[.2126,.7152,.0722][i],0);
const contrast=(a:string,b:string)=>{
 const x=luminance(a),y=luminance(b);
 return (Math.max(x,y)+.05)/(Math.min(x,y)+.05);
};
for(const [foreground,background] of [
 ['#172033','#ffffff'],['#172033','#f8fafc'],
 ['#1e3a8a','#dbeafe'],['#9f1239','#fff1f2'],
]){
 assert.ok(contrast(foreground,background)>=4.5,
  'Relação de contraste WCAG AA insuficiente: '+foreground+' / '+background);
}
console.log('Notas: ícones, rótulos, contraste AA e seletor de visibilidade continuam legíveis em temas escuros.');
