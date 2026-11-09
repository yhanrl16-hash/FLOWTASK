import assert from 'node:assert/strict';
import React from 'react';
import {renderToStaticMarkup} from 'react-dom/server';
import {addRecentMoneyValue,calculateMoneyExpression} from '../src/utils/moneyFieldTools';
import {MoneyHistoryInput} from '../src/components/MoneyHistoryInput';
import {CommentGeneratorView} from '../src/components/CommentGeneratorView';
import {MunicipalTitleFeeGenerator} from '../src/components/MunicipalTitleFeeGenerator';

let history:string[]=[];
for(const value of ['15,50','120,00','300,50','450,25']){
 history=addRecentMoneyValue(history,value);
}
assert.deepEqual(history,['450,25','300,50','120,00'],'Últimos três números são mantidos.');
assert.deepEqual(addRecentMoneyValue(history,'300,5'),['300,50','450,25','120,00'],'Valor repetido vai para o primeiro lugar.');
assert.deepEqual(addRecentMoneyValue(history,''),history,'Apagar sem preencher não registra quantia.');
assert.deepEqual(addRecentMoneyValue(history,'abc'),history,'Valores inválidos não entram no histórico.');
assert.equal(calculateMoneyExpression('100 + 25,50'),'125,50');
assert.equal(calculateMoneyExpression('(100 + 25,50) * 2'),'251,00');
assert.equal(calculateMoneyExpression('100 - 25 / 2'),'87,50');
assert.equal(calculateMoneyExpression('100 / 4'),'25,00');
assert.equal(calculateMoneyExpression('0,10 + 0,20'),'0,30','Arredondamento em centavos.');
assert.throws(()=>calculateMoneyExpression('1 / 0'),/zero/);
assert.throws(()=>calculateMoneyExpression('1 + alert(1)'),/inválida/);
assert.throws(()=>calculateMoneyExpression('2 - 5'),/maior ou igual a zero/);
assert.throws(()=>calculateMoneyExpression('('),/inválida|Expressão/);
const html=renderToStaticMarkup(<MoneyHistoryInput label="Valor da taxa" value="120,00" onChange={()=>{}} userId="test" scope="payment:1" fieldKey="valor"/>);
assert.match(html,/Abrir calculadora de Valor da taxa/);
assert.match(html,/Histórico e calculadora: Valor da taxa/);
const municipal=renderToStaticMarkup(<MunicipalTitleFeeGenerator userId="test"/>);
assert.match(municipal,/Abrir calculadora de Valor da taxa/);
assert.match(municipal,/Modelo IPTU\/LIXO não recuperável dentro de Pagamentos/);
assert.match(municipal,/Incluir modelo: IPTU\/LIXO NÃO RECUPERÁVEL/);
assert.match(municipal,/Data utilizada no nome do boleto/);
const comment=renderToStaticMarkup(<CommentGeneratorView tasks={[]} userId="test"/>);
assert.ok(comment.includes('O modo de preenchimento manual separado foi desativado.'),
 'Gerador não deve calcular parcelas separadas do processo');
assert.ok(!comment.includes('Abrir calculadora de Montante para distribuir entre parcelas do comentário'),
 'A calculadora financeira deve existir apenas na sua aba de origem');
assert.ok(comment.includes('O modo de preenchimento manual separado foi desativado.'),
 'Gerador vazio orienta a selecionar um processo sem duplicar lançamentos');
console.log('Histórico de 3 valores, calculadora segura, cadastro único e gerador sem cálculo paralelo OK.');
