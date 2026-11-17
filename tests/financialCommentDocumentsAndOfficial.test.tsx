import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import React from 'react';
import {renderToStaticMarkup} from 'react-dom/server';
import type {ProcessTask} from '../src/types';
import {importedFinancialBasis} from '../src/utils/importedFinancials';
import {generateOfficialAdministrativeComment,generateOfficialProcessComment} from '../src/utils/officialProcessComment';
import {FINANCIAL_COMMENT_TEMPLATES,financialCommentValues,renderProcessFinancialComment,moneyWords} from '../src/utils/financialCommentTemplates';
import {ProcessStandardCommentCard} from '../src/components/ProcessStandardCommentCard';

const expectedModels=[
 'IPTU/TAXAS – EMPRESA',
 'HISTÓRICO CONTÁBIL – IPTU/TAXAS – EMPRESA',
 'HISTÓRICO CONTÁBIL – TODOS OS DISTRATOS',
 'RESTITUIÇÃO UNILATERAL COM IPTU/TAXAS',
 'RESTITUIÇÃO UNILATERAL SEM IPTU/TAXAS',
 'RESTITUIÇÃO SEM IPTU',
 'RESTITUIÇÃO COM IPTU',
 'AMORTIZAÇÃO SEM IPTU',
 'AMORTIZAÇÃO COM IPTU',
 'SENTENÇA – PAGAMENTO JUDICIAL',
 'SENTENÇA – HISTÓRICO CONTÁBIL',
];
assert.deepEqual(FINANCIAL_COMMENT_TEMPLATES.map(item=>item.title),expectedModels,
 'Modelos genéricos seguem os títulos e a ordem dos históricos contábeis dos distratos');
assert.deepEqual(FINANCIAL_COMMENT_TEMPLATES.map(item=>item.id),expectedModels.map((_,i)=>String(i+1)));
const definitions=FINANCIAL_COMMENT_TEMPLATES.map(item=>item.template).join('\n');
for(const sensitive of ['WILSON DIAS ROCHA','302.157.651-68','JARDIM DOS IPES 3','6.099,92','25/11/2026','RONALD DE SA TEIXEIRA','7.354,15']){
 assert.ok(!definitions.includes(sensitive),'Modelos genéricos não podem conter dados de casos particulares: '+sensitive);
}
assert.match(definitions,/PREFEITURA MUNICIPAL DE \[MUNICÍPIO\/UF\]/);
assert.match(definitions,/DEVOLUÇÃO DE VENDA CANCELADA QUADRA \[QUADRA\]/);
assert.match(definitions,/RESTITUIÇÃO SERÁ EFETUADA APÓS SOLICITAÇÃO DO CLIENTE/);
assert.match(definitions,/TRANSFERÊNCIA BANCÁRIA PARA \[DADOS BANCÁRIOS\]/);
assert.match(definitions,/VIA BOLETO BANCÁRIO PARA AMORTIZAÇÃO NA QUADRA \[QUADRA DE DESTINO\]/);
assert.match(definitions,/REF\. \[NATUREZA DO ACORDO OU CONDENAÇÃO JUDICIAL\]/);
assert.equal(moneyWords(6099.92),'SEIS MIL E NOVENTA E NOVE REAIS E NOVENTA E DOIS CENTAVOS');

const filled:Record<string,string>={
 'MUNICÍPIO/UF':'ARAGUAÍNA/TO','ANO/PERÍODO':'2026',
 'QUADRA':'69','LOTE':'32','LOTEAMENTO':'JARDIM DOS IPÊS II',
 'NOME DO TITULAR':'CLIENTE TESTE','NOME DO(S) TITULAR(ES)':'CLIENTE TESTE',
 'CPF DO(S) TITULAR(ES)':'111.222.333-44',
 'VALOR TOTAL':'7.354,15','VALOR POR EXTENSO':moneyWords(7354.15),
 'QUANTIDADE':'2','QUANTIDADE POR EXTENSO':'DOIS',
 'DESCRIÇÃO DAS PARCELAS':'PARC. 1: 10/12/2026 DE R$ 3.677,07; PARC. 2: 10/01/2027 DE R$ 3.677,08',
 'PARCELAS DESTINADAS AO IPTU/TAXAS':'R$ 500,00 · DATA 10/12/2026',
 'PARCELAS DESTINADAS AO TITULAR':'R$ 6.854,15',
 'PARCELAS DESTINADAS À AMORTIZAÇÃO':'R$ 6.854,15',
 'DADOS BANCÁRIOS':'BANCO TESTE, AG. 1234, CONTA 9876',
 'NOME DO BENEFICIÁRIO':'CLIENTE TESTE','CPF DO BENEFICIÁRIO':'111.222.333-44',
 'NOME DO(S) BENEFICIÁRIO(S)':'CLIENTE TESTE','CPF DO(S) BENEFICIÁRIO(S)':'111.222.333-44',
 'QUADRA DE DESTINO':'10','LOTE DE DESTINO':'20','LOTEAMENTO DE DESTINO':'JARDIM EXEMPLO',
 'NATUREZA DO ACORDO OU CONDENAÇÃO JUDICIAL':'ACORDO JUDICIAL POR DANOS MORAIS / CORREÇÃO DE VALORES / HONORÁRIOS DE SUCUMBÊNCIA',
 'TRANSFERÊNCIA BANCÁRIA / GUIA JUDICIAL':'TRANSFERÊNCIA BANCÁRIA',
 'NÚMERO DO PROCESSO JUDICIAL':'1234567-89.2026.8.27.0000','NÚMERO DO PROCESSO':'1234567-89.2026.8.27.0000',
};
for(const entry of FINANCIAL_COMMENT_TEMPLATES){
 const result=renderProcessFinancialComment(entry.template,filled,{hasDueDates:true});
 assert.deepEqual(result.missing,[],'Todos os campos confirmados permitem gerar '+entry.title);
 assert.doesNotMatch(result.text,/\[[^\]\r\n]+\]/,'Nenhum token não resolvido em '+entry.title);
 assert.match(result.text,/QUADRA 69 LOTE 32 LOTEAMENTO JARDIM DOS IPÊS II/,
  'Imóvel deve ser substituído pelos campos do processo em '+entry.title);
}
const strippedWithoutNumber={...filled,'NÚMERO DO PROCESSO JUDICIAL':'','NÚMERO DO PROCESSO':''};
for(const id of ['10','11']){
 const t=FINANCIAL_COMMENT_TEMPLATES.find(item=>item.id===id)!;
 const result=renderProcessFinancialComment(t.template,strippedWithoutNumber,{hasDueDates:true});
 assert.deepEqual(result.missing,[],'Nº do processo judicial é opcional no histórico de '+t.title);
 assert.doesNotMatch(result.text,/PROCESSO JUDICIAL Nº/);
 assert.ok(result.omitted.some(item=>item.includes('Número do processo judicial')));
}
const simple=FINANCIAL_COMMENT_TEMPLATES[2];
assert.deepEqual(renderProcessFinancialComment(simple.template,{},{}).omitted,[],
 'Histórico contábil simples não alerta sobre parcelas, IPTU ou dados bancários que não pede');
const noCount=renderProcessFinancialComment(FINANCIAL_COMMENT_TEMPLATES[4].template,
 {...filled,'QUANTIDADE':'','QUANTIDADE POR EXTENSO':'','DESCRIÇÃO DAS PARCELAS':''});
assert.ok(noCount.omitted.includes('Parcelamento não cadastrado'));
assert.doesNotMatch(noCount.text,/COM OS VENCIMENTOS:|PARCELA\(S\)/,'Não deixar cronograma fictício sem parcelas');
assert.ok(noCount.text.includes('A RESTITUIÇÃO SERÁ EFETUADA APÓS SOLICITAÇÃO DO CLIENTE'));
const noTax=renderProcessFinancialComment(FINANCIAL_COMMENT_TEMPLATES[6].template,
 {...filled,'ANO/PERÍODO':'','PARCELAS DESTINADAS AO IPTU/TAXAS':'','PARCELAS DESTINADAS AO TITULAR':''},{hasDueDates:true});
assert.deepEqual(noTax.missing,[],'Destinação ao IPTU é omitida, nunca preenchida ficticiamente');
assert.doesNotMatch(noTax.text,/PARCELAS DESTINADAS AO IPTU|VIA BOLETO\(S\)|SALDO DESTINADO AO TITULAR/);
const noAlloc=renderProcessFinancialComment(FINANCIAL_COMMENT_TEMPLATES[3].template,
 {...filled,'ANO/PERÍODO':'','PARCELAS DESTINADAS AO IPTU/TAXAS':'','PARCELAS DESTINADAS AO TITULAR':''},{hasDueDates:true});
assert.deepEqual(noAlloc.missing,[]);
assert.doesNotMatch(noAlloc.text,/REF\. IPTU\/TAXAS|PARCELAS DESTINADAS AO IPTU|SALDO DESTINADO AO TITULAR/);
assert.match(noAlloc.text,/A RESTITUIÇÃO SERÁ EFETUADA APÓS SOLICITAÇÃO DO CLIENTE/);
const noBank=renderProcessFinancialComment(FINANCIAL_COMMENT_TEMPLATES[5].template,
 {...filled,'DADOS BANCÁRIOS':'','CPF DO BENEFICIÁRIO':''},{hasDueDates:true});
assert.ok(noBank.missing.includes('DADOS BANCÁRIOS'),'Não inventar conta ou agência bancária');
assert.ok(noBank.missing.includes('CPF DO BENEFICIÁRIO'),'Não inventar CPF do beneficiário');
const noAmort=renderProcessFinancialComment(FINANCIAL_COMMENT_TEMPLATES[8].template,
 {...filled,'QUADRA DE DESTINO':'','PARCELAS DESTINADAS À AMORTIZAÇÃO':''},{hasDueDates:true});
assert.ok(noAmort.missing.includes('QUADRA DE DESTINO'),'Não inventar imóvel de amortização');
assert.ok(noAmort.missing.includes('PARCELAS DESTINADAS À AMORTIZAÇÃO'),'Não inventar valor amortizado');

// Exemplo do comentário oficial: estrutura solicitada pelo usuário, sem trocar
// as referências reais dos demais processos pelos dados desse exemplo.
const financialInput={hasInspectionPhoto:true,hasImprovements:false,
 defaultingSinceDate:'2025-05-10',iptuRevenueItems:[],costRevenueItems:[]};
const admin={...financialInput,importedFinancials:{
 basis:importedFinancialBasis(financialInput),costs:526.65,provisioned:7354.15,
}};
const task={
 id:'proc-sample',processNumber:'PROC-TESTE',category:'Distrato Unilateral',
 clientId:'69744',clientName:'RONALD DE SA TEIXEIRA',
 quadra:'69',lote:'32',loteamento:'JARDIM DOS IPÊS II',
 adminCancellationData:admin,
} as unknown as ProcessTask;
const official=generateOfficialAdministrativeComment(task);
const expected=`ID DO CLIENTE: 69744 - RONALD DE SA TEIXEIRA - QUADRA 69 - LOTE 32 - LOTEAMENTO JARDIM DOS IPÊS II.
CONTRATO CANCELADO ADMINISTRATIVAMENTE (INADIMPLENCIA)
POSSUI VISTORIA COM FOTO - SIM
POSSUI BENFEITORIA - NAO
CLIENTE TEM VALOR A SER RESTITUIDO: SIM
CLIENTE INADIMPLENTE DESDE: 10/05/2025
ID CLIENTE: 69744 QUADRA 69 LOTE 32
LOTEAMENTO JARDIM DOS IPÊS II
VALORES
CUSTAS: R$ 526,65
PARA ESSE DISTRATO NÃO HÁ IPTU EM ABERTO.
PROVISIONADO: R$ 7.354,15`;
assert.equal(official,expected,'O comentário oficial precisa reproduzir integralmente a estrutura de referência');
assert.equal(generateOfficialProcessComment(task),official,'O mesmo texto é usado no processo e no CAPYS');
assert.equal(task.adminCancellationData!.importedFinancials!.provisioned,7354.15,'O texto não altera o provisionado');
assert.equal(task.adminCancellationData!.importedFinancials!.costs,526.65,'O texto não altera as custas');
const preview=renderToStaticMarkup(<ProcessStandardCommentCard task={task}/>);
assert.match(preview,/Gerador de Comentários — distratos e históricos contábeis/);
assert.ok(preview.includes('Padrão oficial: identificação do cliente'));
assert.ok(preview.includes('RONALD DE SA TEIXEIRA'));
assert.ok(preview.includes('7.354,15'));
const capys=renderToStaticMarkup(<ProcessStandardCommentCard purpose="capys" task={task}/>);
assert.ok(capys.includes('7.354,15')&&capys.includes('526,65'),'CAPYS utiliza a mesma prévia oficial');
const standardWithData=financialCommentValues(task);
assert.equal(standardWithData['QUADRA'],'69');
assert.equal(standardWithData['LOTE'],'32');
assert.equal(standardWithData['NOME DO TITULAR'],'RONALD DE SA TEIXEIRA');
assert.ok(!standardWithData['DADOS BANCÁRIOS'],'Não deduzir conta bancária do nome do titular');
assert.ok(readFileSync('src/components/ProcessStandardCommentCard.tsx','utf8').includes('configuredFinancialTemplate(financialId,template?.template'),
 'Modelos personalizados nas configurações continuam sendo respeitados');
console.log('11 históricos contábeis, termos genéricos, dados ausentes, comentário oficial e CAPYS: OK.');
