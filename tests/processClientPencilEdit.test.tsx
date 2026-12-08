import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import React from 'react';
import {renderToStaticMarkup} from 'react-dom/server';
import {ProcessClientTab} from '../src/components/ProcessClientTab';
import type {ProcessTask} from '../src/types';

const task={
 id:'process-client-pencil-test',
 clientName:'Maria Souza',clientId:'123',enterprise:'A5',loteamento:'Jardim',
 quadra:'10',lote:'03',sublote:'',companySpe:'Incorporadora',
 customFields:{},customFieldLabels:{},
} as ProcessTask;
const render=(canEdit:boolean)=>renderToStaticMarkup(<ProcessClientTab task={task} {...(canEdit?{onOpenEdit:()=>{}}:{})}/>);
const editable=render(true);
for(const field of ['Nome do titular','ID do cliente','Empreendimento / Obra','Loteamento','Identificação do imóvel','SPE / Incorporadora']){
 assert.ok(editable.includes('aria-label="Editar '+field+'"'),'Lápis individual para '+field);
}
assert.equal((editable.match(/aria-label="Editar /g)||[]).length,6,'Um botão por informação consolidada; quadra e lote integram a identificação do imóvel');
assert.doesNotMatch(editable,/Editar dados cadastrais/,'Cabeçalho não contém mais o botão grande');
assert.match(editable,/Maria Souza/,'Valores continuam visíveis');
assert.match(editable,/focus-visible:outline/,'Atalho de edição é acessível pelo teclado');
assert.ok(!render(false).includes('aria-label="Editar '),'Sem rota de edição, não expor lápis inativo');
const withSublote=renderToStaticMarkup(<ProcessClientTab task={{...task,sublote:'B1'}} onOpenEdit={()=>{}}/>);
assert.ok(!withSublote.includes('Sublote / Etapa'),'Sublote legado não aparece nem pode ser editado no resumo');
const source=readFileSync('src/components/ProcessClientTab.tsx','utf8');
assert.match(source,/onClick=\{\(\)=>onOpenEdit\(task\)\}/,'Lápis mantém fluxo de edição cadastral com validações existentes');
console.log('Edição por lápis: controles individuais, dados visíveis e fluxo existente preservados.');

const complete=renderToStaticMarkup(<ProcessClientTab task={{...task,terminationReason:'Desistência',clientBlocks:['Bloqueio 11'],customFields:{'Comissão em aberto':'Sim','Inscrição no SPC — comissão em aberto':'Não'}}}/>);
assert.match(complete,/Motivo do distrato/);assert.match(complete,/Desistência/);assert.match(complete,/Bloqueio 11/);assert.match(complete,/Comissão em aberto/);assert.match(complete,/Inscrição no SPC/);
