import assert from 'node:assert/strict';
import React from 'react';
import {renderToStaticMarkup} from 'react-dom/server';
import type {ProcessTask} from '../src/types';
import {ProcessClientTab} from '../src/components/ProcessClientTab';
import {getUniqueProcessCustomFields,processFieldRelevance} from '../src/utils/processCustomFieldDeduplication';

// A importação pode enviar as colunas em qualquer ordem. A exibição segue
// a importância operacional para a conferência de distratos.
const imported={
 'USR. CADASTRO':'Eudila Ferreira',
 'CNPJ da empresa':'13547983000122',
 'Caminho do processo':'Z:\\COBRANÇA\\5.7 CELULA DE DISTRATO\\B1\\LAURIANO CARDOSO PIMENTA',
 'CHAVE':'B1E022288',
 'DATA E HORA QUE O ACORDO FOI FEITO':'11/11/26 17:50',
 'VISTORIA COM FOTO':'SIM',
 'Cidade da obra':'Araporã',
 'CPF/CNPJ DO CLIENTE':'96090170100',
 'VENDA':'2288',
 'VALOR DAS CUSTAS':'R$ 0,00',
 'INADIMPLÊNCIA DESDE':'25/04/2026',
 'Cód. empresa':'85',
 'VALOR A SER PROVISIONADO':'R$ 0,00',
 'TIPO DO DISTRATO':'UNILATERAL ZERADO',
 'STATUS DA VISTORIA':'SEM CONSTRUÇÃO',
 'UF da obra':'MG',
 'Assunto extraordinário':'Campo sem prioridade definida',
 'Atividade técnica':'Outro campo sem prioridade'
};
const snapshot=JSON.stringify(imported);
const expected=[
 'CPF/CNPJ DO CLIENTE',
 'TIPO DO DISTRATO',
 'INADIMPLÊNCIA DESDE',
 'VALOR A SER PROVISIONADO',
 'VALOR DAS CUSTAS',
 'VISTORIA COM FOTO',
 'STATUS DA VISTORIA',
 'VENDA',
 'CHAVE',
 'DATA E HORA QUE O ACORDO FOI FEITO',
 'CNPJ da empresa',
 'Cód. empresa',
 'Cidade da obra',
 'UF da obra',
 'USR. CADASTRO',
 'Caminho do processo',
 'Assunto extraordinário',
 'Atividade técnica'
];
const ordered=getUniqueProcessCustomFields(imported);
assert.deepEqual(ordered.map(item=>item.label),expected);
assert.equal(JSON.stringify(imported),snapshot,'A ordenação não altera dados importados nem sua sequência original');
assert.equal(ordered.find(item=>item.label==='VALOR DAS CUSTAS')?.value,'R$ 0,00');
assert.equal(ordered.find(item=>item.label==='VALOR A SER PROVISIONADO')?.value,'R$ 0,00','Valores zero distintos permanecem visíveis');
assert.equal(processFieldRelevance('Inadimplência desde'),processFieldRelevance('INADIMPLENCIA DESDE'),'Acentos não alteram a prioridade');

// Mesmo com aliases e chaves compostas, o campo equivalente deve aparecer uma só vez.
const aliases=getUniqueProcessCustomFields({
 ...imported, Venda:'2288',Chave:'B1E022288','Cód. empresa2':'85'
});
for(const value of ['2288','B1E022288','85']){
 assert.equal(aliases.filter(item=>item.value===value).length,1,'Valor consolidado: '+value);
}

const task={
 id:'cadastro',category:'Distrato Unilateral',processType:'UNILATERAL ZERADO',
 clientName:'LAURIANO CARDOSO PIMENTA',clientId:'221357',
 quadra:'14',lote:'19',enterprise:'B1E02',loteamento:'JARDIM DOS IPES (B1)',
 companySpe:'B1 EMPREENDIMENTOS IMOBILIARIOS LTDA',
 customFields:{
   'Loteamento cadastrado':'JARDIM DOS IPES (B1)',
   'LOTEAMENTO':'CARTEIRA DE RECEBIVEIS - JARDIM DOS IPES',
   ...imported
 }
} as unknown as ProcessTask;
const html=renderToStaticMarkup(<ProcessClientTab task={task}/>);
const clientLabels=['Nome do titular','ID do cliente','Identificação do imóvel','Loteamento','Empreendimento / Obra','SPE / Incorporadora'];
const indexes=clientLabels.map(label=>html.indexOf('>'+label+'</span>'));
assert.ok(indexes.every(index=>index>=0),'Todos os campos essenciais continuam no resumo');
assert.deepEqual([...indexes].sort((a,b)=>a-b),indexes,'O resumo mostra identificação e imóvel antes do cadastro complementar');
assert.ok(html.includes('Divergência no cadastro:'),'Divergências de loteamento continuam explícitas');
assert.ok(html.includes('QUADRA 14 E LOTE 19'));
assert.ok(html.indexOf('>TIPO DO DISTRATO</span>')<html.indexOf('>USR. CADASTRO</span>'),'Relevância é aplicada ao JSX real');

console.log('Cadastro: campos essenciais em primeiro lugar, dados complementares ordenados e informações importadas preservadas.');
