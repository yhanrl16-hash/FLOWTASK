import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import React from 'react';
import {renderToStaticMarkup} from 'react-dom/server';
import {CommentGeneratorView} from '../src/components/CommentGeneratorView';
import {buildDistratoAccountingHistories,DISTRATO_HISTORY_BASE} from '../src/utils/distratoAccountingHistories';
import {appendGeneratedCommentBatch} from '../src/utils/generatedCommentBatch';
import {GENERATOR_COMMENT_MODELS} from '../src/utils/generatorCommentCatalog';
import type {ProcessTask,User} from '../src/types';

const text='VALOR DOC. [pgto_NumNF] - [pgto_NomeFornecedor] REF. DISTRATO DE VENDA CANCELADA, QUADRA 06, LOTE 03, LOTEAMENTO JARDIM EUROPA';
const sample=buildDistratoAccountingHistories({
 quadra:'QUADRA 06',lote:'LT 03',loteamento:'LOTEAMENTO LOTEAMENTO JARDIM EUROPA'
});
assert.equal(DISTRATO_HISTORY_BASE,'VALOR DOC. [pgto_NumNF] - [pgto_NomeFornecedor] REF. DISTRATO DE VENDA CANCELADA');
assert.deepEqual(sample.map(item=>item.id),['aPagar','pago']);
assert.equal(sample[0].text,text);
assert.equal(sample[1].text,text,'Histórico Pago mantém o mesmo cabeçalho VALOR DOC solicitado.');
assert.equal(sample[0].label,'Histórico contábil — A pagar (36)');
assert.equal(sample[1].label,'Histórico contábil — Pago (24)');
assert.doesNotMatch(text,/LOTEAMENTO LOTEAMENTO/);
assert.match(text,/\[pgto_NumNF\] - \[pgto_NomeFornecedor\]/,'Tokens para integração contábil não devem ser preenchidos com dados inventados.');
assert.deepEqual(buildDistratoAccountingHistories({}).map(item=>item.text),['',''],'Imóvel sem identificação não produz histórico falso.');
const partial=buildDistratoAccountingHistories({quadra:'QD. 107',lote:'LOTE 11'});
assert.match(partial[0].text,/QUADRA 107, LOTE 11$/);
assert.doesNotMatch(partial[0].text,/LOTEAMENTO/);

const user={id:'u',name:'Operador',role:'Administrador'} as User;
const task={
 id:'t',processNumber:'T-001',clientName:'CLIENTE',
 category:'Distrato Unilateral',quadra:'06',lote:'03',loteamento:'LOTEAMENTO JARDIM EUROPA',
 comments:[{id:'c1',content:'Comentário antigo'}],auditLogs:[]
} as unknown as ProcessTask;
const entries=[
 {model:'RESTITUIÇÃO UNILATERAL COM IPTU/TAXAS',content:'Comentário do distrato'},
 ...sample.map(item=>({model:item.label,content:item.text}))
];
const updated=appendGeneratedCommentBatch(task,entries,user,'2026-11-07T15:00:00.000Z','history-batch');
assert.equal(updated.comments.length,4,'Um salvamento registra os três novos textos sem apagar os antigos.');
assert.equal(updated.comments.at(-1)?.content,'Comentário antigo');
assert.ok(updated.comments.slice(0,3).every(item=>item.content.includes('COMENTÁRIO GERADO')));
assert.equal(new Set(entries.map(item=>item.model)).size,3);
assert.ok(GENERATOR_COMMENT_MODELS.length>=12,'Os modelos existentes permanecem disponíveis.');

const html=renderToStaticMarkup(<CommentGeneratorView tasks={[task]} userId="history-test"
 onSaveAllGeneratedComments={()=>true}/>);
assert.match(html,/Históricos contábeis — A pagar \(36\) e Pago \(24\)/);
assert.match(html,/Copiar histórico A pagar/);
assert.match(html,/Copiar histórico Pago/);
assert.match(html,/data-preview-kind="aPagar"/);
assert.match(html,/data-preview-kind="pago"/);
const source=readFileSync(new URL('../src/components/CommentGeneratorView.tsx',import.meta.url),'utf8');
assert.match(source,/onSaveAllGeneratedComments\(selected\.id,entries\)/,'Comentário e ambos os históricos salvos num lote.');
assert.match(source,/histories\.map\(item=>\(\{model:item\.label,content:item\.text\}\)\)/,
 'Gerador utiliza os dois históricos derivados do mesmo processo');
assert.match(source,/histories\.some\(item=>!item\.text\.trim\(\)\)/,
 'Bloquear dados insuficientes antes do salvamento');
console.log('Históricos de distrato para todos os modelos: tokens preservados, mesma referência Pago/A pagar, sem loteamento duplicado e salvamento atômico OK.');
