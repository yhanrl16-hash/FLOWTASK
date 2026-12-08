import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import React from 'react';
import {renderToStaticMarkup} from 'react-dom/server';
import type {ProcessTask} from '../src/types';
import {MUNICIPAL_PREFEITURAS} from '../src/utils/municipalTransferFee';
import {
 municipalityForSupplier,municipalityForLoteamento,
 municipalityLoteamentos,validMunicipalLoteamento,
} from '../src/utils/municipalLoteamentos';
import {MunicipalTitleFeeGenerator} from '../src/components/MunicipalTitleFeeGenerator';
import {LoteamentoSelect} from '../src/components/LoteamentoSelect';

const config={options:{loteamento:['LAGO DO SOL (P2)','JARDIM NOVO (PG2)','OBRA SEM CÓDIGO','RECANTO NOVO (A3)']}};
const expected:Record<string,string[]>={
 'ARAGUAÍNA':['JARDIM DOS IPES I (A3)','JARDIM DOS IPES II (A4)','JARDIM DOS IPES III (A5)'],
 'ARAPORÃ':['JARDIM DOS IPES (B1)'],
 'GURUPI':['CAMPO BELLO (ICONE)','JARDIM BOULEVARD (FFR)'],
 'PALMAS':['COND. PRIVILLEGE (CONP)','FLOR DO CERRADO (RCJI)'],
 'PORANGATU':['JARDIM DOS IPES (PG2)','JARDIM EUROPA (P4)'],
 'PORTO NACIONAL':['CAMPO BELLO LUZ (CBLUZ)','FLOR DO CERRADO (P2)','LAGUNA I (LAGUN)','LAGUNA II (ITAGY)','LAGUNA III (L6)'],
 'SORRISO':['JARDIM DOS IPES (G6)'],
};
for(const city of MUNICIPAL_PREFEITURAS){
 assert.equal(municipalityForSupplier(city.nome,city.uf),city.cidade);
 const options=municipalityLoteamentos(city.cidade,config);
 assert.deepEqual(options,expected[city.cidade],city.cidade);
 assert.ok(!options.includes('OBRA SEM CÓDIGO'),'Não adivinhar município');
 for(const lot of options)assert.ok(validMunicipalLoteamento(lot,city.cidade,config));
}
assert.equal(municipalityForSupplier('Prefeitura Municipal de Araguaina','to'),'ARAGUAÍNA');
assert.equal(municipalityForSupplier('PREFEITURA MUNICIPAL DE ARAGUAÍNA','GO'),null);
assert.equal(municipalityForSupplier('FORNECEDOR PARTICULAR','TO'),null);
assert.equal(municipalityForLoteamento('JARDIM DOS IPES (B1)'),'Araporã');
assert.equal(municipalityForLoteamento('JARDIM DOS IPES (G6)'),'Sorriso');
assert.equal(municipalityForLoteamento('JARDIM EUROPA (P4)'),'Porangatu');
assert.equal(municipalityForLoteamento('OBRA DESCONHECIDA'),null);
assert.equal(validMunicipalLoteamento('JARDIM EUROPA (P4)','ARAGUAÍNA',config),false);
assert.equal(validMunicipalLoteamento('JARDIM EUROPA (P4)',null,config),true);
const tasks=[
 {enterprise:'A3',loteamento:'BAIRRO AURORA'},
 {enterprise:'A3',loteamento:'BAIRRO AURORA'},
 {enterprise:'P4',loteamento:'BAIRRO PORTO'},
 {enterprise:'A3',loteamento:'JARDIM EUROPA (P4)'},
 {enterprise:'',loteamento:'SEM LIGAÇÃO'},
] as ProcessTask[];
const araguaina=municipalityLoteamentos('ARAGUAÍNA',config,tasks);
assert.ok(!araguaina.includes('BAIRRO AURORA'),'Processo sem município cadastrado não cria opção nova');
assert.equal(araguaina.filter(value=>value==='BAIRRO AURORA').length,0);
assert.ok(!araguaina.includes('BAIRRO PORTO'));
assert.ok(!araguaina.includes('JARDIM EUROPA (P4)'));
assert.ok(!araguaina.includes('SEM LIGAÇÃO'));
assert.ok(!validMunicipalLoteamento('BAIRRO AURORA','ARAGUAÍNA',config,tasks));
assert.ok(!validMunicipalLoteamento('BAIRRO AURORA','GURUPI',config,tasks));

const strict=renderToStaticMarkup(<LoteamentoSelect value="JARDIM EUROPA (P4)" onChange={()=>{}}
 ariaLabel="Loteamento / identificação" allowedOptions={araguaina} strictOptions/>);
assert.match(strict,/JARDIM DOS IPES I \(A3\)/);
assert.doesNotMatch(strict,/JARDIM EUROPA|CAMPO BELLO|LAGUNA/);

const task={
 id:'prefeitura-teste',clientName:'PREFEITURA MUNICIPAL DE ARAGUAÍNA',
 enterprise:'A3',loteamento:'JARDIM EUROPA (P4)',quadra:'02',lote:'38',
} as ProcessTask;
const html=renderToStaticMarkup(<MunicipalTitleFeeGenerator task={task} tasks={[task]} userId="test-user"/>);
const start=html.indexOf('aria-label="Loteamento / identificação"');
assert.ok(start>0);
const dropdown=html.slice(start,html.indexOf('</select>',start));
assert.match(dropdown,/JARDIM DOS IPES I \(A3\)/);
assert.match(dropdown,/JARDIM DOS IPES II \(A4\)/);
assert.match(dropdown,/JARDIM DOS IPES III \(A5\)/);
assert.doesNotMatch(dropdown,/JARDIM EUROPA|CAMPO BELLO|LAGUNA/);
assert.match(html,/Exibindo apenas empreendimentos de ARAGUAÍNA/);
assert.doesNotMatch(html,/LOTEAMENTO JARDIM EUROPA/);

const generator=readFileSync('src/components/MunicipalTitleFeeGenerator.tsx','utf8');
const parent=readFileSync('src/components/CommentGeneratorView.tsx','utf8');
assert.match(parent,/<MunicipalTitleFeeGenerator[^>]*tasks=\{tasks\}/);
assert.match(generator,/buildMunicipalFeeOutputs\(\{\.\.\.values,loteamento:loteamentoSelecionado\}/);
assert.match(generator,/strictOptions=\{Boolean\(municipio\)\}/);
assert.match(generator,/allowedOptions=\{allowedLoteamentos\|\|undefined\}/);
console.log('Filtro municipal: sete cidades, códigos históricos, loteamentos dos processos, seleção consistente e comentário protegido OK.');
