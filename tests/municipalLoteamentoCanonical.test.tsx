import assert from 'node:assert/strict';
import React from 'react';
import {renderToStaticMarkup} from 'react-dom/server';
import type {ProcessTask} from '../src/types';
import {
 canonicalMunicipalLoteamento,municipalityForLoteamento,
 municipalityLoteamentos,validMunicipalLoteamento,
} from '../src/utils/municipalLoteamentos';
import {MunicipalTitleFeeGenerator} from '../src/components/MunicipalTitleFeeGenerator';

assert.equal(canonicalMunicipalLoteamento('LOTEAMENTO LAGUNA II'), 'LAGUNA II (ITAGY)');
assert.equal(canonicalMunicipalLoteamento('LOTEAMENTO LAGUNA II (ITAGY)'), 'LAGUNA II (ITAGY)');
assert.equal(canonicalMunicipalLoteamento('LOT. LAGUNA II'), 'LAGUNA II (ITAGY)');
assert.equal(canonicalMunicipalLoteamento('  laguna   ii '), 'LAGUNA II (ITAGY)');
assert.equal(canonicalMunicipalLoteamento('LAGUNA II (ITAGY)'), 'LAGUNA II (ITAGY)');
assert.equal(canonicalMunicipalLoteamento('LOTEAMENTO LAGUNA III'), 'LAGUNA III (L6)');
assert.equal(canonicalMunicipalLoteamento('LOTEAMENTO JARDIM DOS IPES (G6)'), 'JARDIM DOS IPES (G6)');
assert.equal(canonicalMunicipalLoteamento('LOTEAMENTO JARDIM DOS IPES (B1)'), 'JARDIM DOS IPES (B1)');
assert.equal(canonicalMunicipalLoteamento('JARDIM DOS IPES'), 'JARDIM DOS IPES', 'Sem código e nome ambíguo não devem ser atribuídos a uma obra qualquer');
assert.equal(canonicalMunicipalLoteamento('JARDIM DOS IPES','B1'), 'JARDIM DOS IPES (B1)');
assert.equal(canonicalMunicipalLoteamento('JARDIM DOS IPES','SPE G6'), 'JARDIM DOS IPES (G6)');
assert.equal(canonicalMunicipalLoteamento('LAGUNA II (P4)'), 'LAGUNA II (P4)', 'Não reescrever código conflitante');
assert.equal(canonicalMunicipalLoteamento('LOTEAMENTO BAIRRO NOVO'), 'BAIRRO NOVO');
assert.equal(municipalityForLoteamento('LOTEAMENTO LAGUNA II'), 'Porto Nacional');
assert.equal(municipalityForLoteamento('LOTEAMENTO JARDIM DOS IPES (G6)'), 'Sorriso');

const catalog={options:{loteamento:[
 'LOTEAMENTO LAGUNA II',
 'LOTEAMENTO LAGUNA II (ITAGY)',
 'LAGUNA II (ITAGY)',
 'LOTEAMENTO LAGUNA I',
 'LOTEAMENTO JARDIM EUROPA',
]}};
const tasks=[
 {id:'a',enterprise:'ITAGY',loteamento:'LOTEAMENTO LAGUNA II'},
 {id:'b',enterprise:'ITAGY',loteamento:'LAGUNA II (ITAGY)'},
 {id:'c',enterprise:'ITAGY',loteamento:'LOT. LAGUNA II'},
 {id:'d',enterprise:'P4',loteamento:'LOTEAMENTO JARDIM EUROPA'},
 {id:'e',enterprise:'A3',loteamento:'JARDIM DOS IPES I (A3)'},
] as ProcessTask[];
const port=municipalityLoteamentos('PORTO NACIONAL',catalog,tasks);
assert.equal(port.filter(row=>row==='LAGUNA II (ITAGY)').length,1, 'Um único nome correto deve ficar na lista');
assert.ok(port.includes('LAGUNA I (LAGUN)'));
assert.ok(port.includes('LAGUNA III (L6)'));
assert.ok(!port.some(row=>/^LOTEAMENTO\s/i.test(row)), 'Lista não deve conter prefixo desnecessário');
assert.ok(!port.some(row=>row==='LAGUNA II'), 'Não repetir versão sem código');
assert.ok(!port.includes('JARDIM EUROPA (P4)'), 'Município continua restrito');
assert.ok(validMunicipalLoteamento('LOTEAMENTO LAGUNA II','PORTO NACIONAL',catalog,tasks));
assert.ok(validMunicipalLoteamento('LOTEAMENTO LAGUNA II (ITAGY)','PORTO NACIONAL',catalog,tasks));
assert.ok(!validMunicipalLoteamento('LOTEAMENTO LAGUNA II','GURUPI',catalog,tasks));

const withoutKnown=municipalityLoteamentos('SORRISO',catalog,[{enterprise:'SPE G6',loteamento:'JARDIM DOS IPES'} as ProcessTask]);
assert.deepEqual(withoutKnown,['JARDIM DOS IPES (G6)']);
const arapora=municipalityLoteamentos('ARAPORÃ',catalog,[{enterprise:'B1E02',loteamento:'JARDIM DOS IPES'} as ProcessTask]);
assert.deepEqual(arapora,['JARDIM DOS IPES (B1)']);

const task={
 id:'prefeitura-porto',processNumber:'2026-300',clientName:'PREFEITURA MUNICIPAL DE PORTO NACIONAL',
 quadra:'02',lote:'38',enterprise:'ITAGY',loteamento:'LOTEAMENTO LAGUNA II',
} as ProcessTask;
const html=renderToStaticMarkup(<MunicipalTitleFeeGenerator task={task} tasks={[task,...tasks]} userId="test-user"/>);
const start=html.indexOf('aria-label="Loteamento / identificação"');
assert.ok(start>0,'O seletor deve existir');
const choices=html.slice(start,html.indexOf('</select>',start));
assert.equal((choices.match(/>LAGUNA II \(ITAGY\)<\/option>/g)||[]).length,1,'Não repetir opção no dropdown');
assert.doesNotMatch(choices,/LOTEAMENTO LAGUNA II/,'Nome antigo não deve aparecer no dropdown');
assert.match(choices,/<option value="LAGUNA II \(ITAGY\)" selected=""/,'Nome antigo deve selecionar automaticamente o canônico');
assert.match(html,/LOTEAMENTO LAGUNA II \(ITAGY\)/,'Comentário usa padrão correto');
assert.doesNotMatch(html,/LOTEAMENTO LOTEAMENTO LAGUNA II/,'Não duplicar palavra loteamento no texto');
console.log('Renomeação municipal: nomes importados sem prefixo/código, grafia oficial, sem duplicação, seleção e comentário coerentes OK.');
