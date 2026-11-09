import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import React from 'react';
import {renderToStaticMarkup} from 'react-dom/server';
import type {ProcessTask} from '../src/types';
import {ProcessStandardCommentCard} from '../src/components/ProcessStandardCommentCard';
import {financialCommentValues,renderFinancialComment} from '../src/utils/financialCommentTemplates';
import {commentFieldOrigin} from '../src/utils/commentProcessBindings';

const sample={
 id:'p1',processNumber:'PROC-42',category:'Distrato Unilateral',clientId:'10',clientName:'CLIENTE ATUAL',
 clientDoc:'',enterprise:'Jardins',loteamento:'Jardim Azul',quadra:'06',lote:'03',
 customFields:{municipio:'Palmas',uf:'TO',quadraDestino:'07'},
 customFieldLabels:{municipio:'Município',uf:'UF',quadraDestino:'QUADRA DE DESTINO'},
 paymentAllocations:{iptu:{amount:153.22,paymentDate:'2026-11-25',paymentProcessNumber:'PG-07'}},
 installmentMaintenance:{totalAmount:200,count:2,fixedCents:{},rows:[],updatedAt:'2026-11-09'},
 generatedProcessComment:'TEXTO ANTIGO COM OUTRO NOME E OUTRO VALOR',
 generatedFinancialComments:{'1':'TEXTO VELHO FINANCEIRO'},
} as unknown as ProcessTask;
const values=financialCommentValues(sample);
assert.equal(values['QUADRA'],'06');
assert.equal(values['LOTEAMENTO'],'Jardim Azul');
assert.equal(values['MUNICÍPIO/UF'],'Palmas/TO');
assert.equal(values['QUADRA DE DESTINO'],'07');
assert.match(values['PARCELAS DESTINADAS AO IPTU/TAXAS'],/153,22/);
assert.match(values['PARCELAS DESTINADAS AO IPTU/TAXAS'],/25\/11\/2026/);
assert.equal(values['QUANTIDADE'],'2');
assert.equal(values['QUANTIDADE POR EXTENSO'],'DOIS');
const rendered=renderFinancialComment('PGTO À PREFEITURA DE [MUNICÍPIO/UF] - QUADRA [QUADRA]',values);
assert.equal(rendered.text,'PGTO À PREFEITURA DE Palmas/TO - QUADRA 06');
assert.deepEqual(rendered.missing,[]);
const oldHtml=renderToStaticMarkup(<ProcessStandardCommentCard task={sample} onInsertCommentIntoTask={()=>{}}/>);
assert.ok(oldHtml.includes('CLIENTE ATUAL'),'Comentário oficial usa dados atuais');
assert.ok(!oldHtml.includes('TEXTO ANTIGO COM OUTRO NOME E OUTRO VALOR'),'Texto antigo não substitui a prévia');
assert.ok(oldHtml.includes('Fonte única: processo'));
assert.ok(!oldHtml.includes('Digitar dados manualmente'));
assert.ok(!oldHtml.includes('Preencher'));
assert.ok(!oldHtml.includes('Editar Texto'));
assert.ok(!oldHtml.includes('Confirmar</button>'));
const changed={...sample,clientName:'CLIENTE ATUALIZADO',quadra:'09',generatedProcessComment:sample.generatedProcessComment};
const newHtml=renderToStaticMarkup(<ProcessStandardCommentCard task={changed}/>);
assert.ok(newHtml.includes('CLIENTE ATUALIZADO'),'Novo cadastro reflete automaticamente no comentário');
assert.ok(!newHtml.includes('CLIENTE ATUAL</'),'Nome anterior não permanece no comentário');
assert.equal(commentFieldOrigin('ANO/PERÍODO'),'admin');
assert.equal(commentFieldOrigin('QUADRA DE DESTINO'),'cliente');
assert.equal(commentFieldOrigin('DADOS BANCÁRIOS'),'pagamento');
const generator=readFileSync('src/components/CommentGeneratorView.tsx','utf8');
assert.ok(generator.includes("const values=selected?financialCommentValues(selected):{}"),'Gerador global recebe dados do processo');
assert.ok(!generator.includes('manualMode'),'Gerador global não permite substituir o processo por dados digitados');
assert.ok(!generator.includes('MoneyHistoryInput'),'Manutenção financeira não é duplicada dentro dos comentários');
assert.ok(!generator.includes('CommentManualFields'),'Formulário paralelo de dados foi removido');
assert.ok(!generator.includes('setConfirmed'),'Sem confirmações locais que sobrescrevem cadastro');
assert.ok(generator.includes('Salvar comentário e 2 históricos no processo'),'Manter escrita atômica dos comentários publicados');
const modal=readFileSync('src/components/ProcessDetailModal.tsx','utf8');
assert.ok(modal.includes('onNavigateToSource={tab=>setActiveTab(tab)}'),'Link aos dados do processo');
console.log('Comentários: dados atuais do processo, valores financeiros únicos, legado preservado sem substituir prévia, navegação e ausência de campos manuais: OK.');
