import assert from 'node:assert/strict';
import React from 'react';
import {renderToStaticMarkup} from 'react-dom/server';
import {buildMunicipalFeeOutputs,defaultMunicipalFeeValues,MUNICIPAL_PREFEITURAS} from '../src/utils/municipalTransferFee';
import {finalCommentText} from '../src/utils/finalCommentText';
import {generatePaymentComment} from '../src/utils/processCommentGenerator';
import {generateOfficialAdministrativeComment,withAdministrativeDefaultingDate} from '../src/utils/officialProcessComment';
import {MunicipalTitleFeeGenerator} from '../src/components/MunicipalTitleFeeGenerator';
import type {ProcessTask} from '../src/types';
const values={...defaultMunicipalFeeValues(),fornecedor:MUNICIPAL_PREFEITURAS[0].nome,uf:'TO',descricaoTaxa:'IPTU',ano:'2024 A 2026',valor:'2052,21',descricaoInsumo:'DESPESAS DE LOTE EM ESTOQUE',venda:'',quadra:'17',lote:'34',loteamento:'LAGUNA I (LAGUN)',numeroDocumento:'',dataPagamento:'2026-11-10',numeroProcessoPagamento:''};
const outputs=buildMunicipalFeeOutputs(values);
for(const output of outputs)assert.deepEqual(output.missing,[],'Blank optional fields and a populated year range do not block copying');
assert.equal(outputs[0].text,'PGTO DE PREFEITURA MUNICIPAL DE PORTO NACIONAL - TO REF. - IPTU 2024 A 2026 NO VALOR DE R$ 2.052,21 - DESCRIÇÃO INSUMO: DESPESAS DE LOTE EM ESTOQUE - QUADRA 17 LOTE 34 - LOTEAMENTO LAGUNA I (LAGUN).');
assert.doesNotMatch(outputs[0].text,/VENDA|\[|NÃO INFORMAD|NUMNF/);
assert.equal(outputs[3].text,'10-11-2026 PREFEITURA MUNICIPAL DE PORTO NACIONAL R$ 2.052,21 - PGTO');
for(const index of [1,2])assert.match(outputs[index].text,/\[PGTO_NUMNF\] - \[PGTO_NOMEFORNECEDOR\]/,'Accounting system literals remain unchanged');
for(const key of ['fornecedor','uf','descricaoTaxa','ano','valor','descricaoInsumo','venda','quadra','lote','loteamento','dataPagamento','numeroProcessoPagamento'] as const){
 const partial=buildMunicipalFeeOutputs({...values,[key]:''});assert.deepEqual(partial[0].missing,[],key+' may be omitted');assert.doesNotMatch(partial[0].text,/\[|NÃO INFORMAD| - \./);assert.doesNotMatch(partial[3].text,/\[/);
}
for(const output of buildMunicipalFeeOutputs(defaultMunicipalFeeValues()))assert.equal(output.text,'','Auto-filled year alone must not create a payment/comment');
assert.match(buildMunicipalFeeOutputs({...values,valor:'0'})[0].text,/R\$ 0,00/,'Explicit zero remains a known amount');
assert.ok(buildMunicipalFeeOutputs({...values,valor:'abc'})[0].missing.includes('valor'));
for(const period of ['2026','2024 A 2026','EXERCÍCIOS ANTERIORES','ATÉ OUTUBRO DE 2026','COMPETÊNCIAS 2024/2025 E 2026','PERÍODO A CONFERIR']){
 const result=buildMunicipalFeeOutputs({...values,ano:period});
 for(const index of [0,1,2]){assert.ok(result[index].text.includes(period),'Texto do período deve ir ao comentário sem interpretação numérica');assert.deepEqual(result[index].missing,[]);}
}
const textual=buildMunicipalFeeOutputs({...values,descricaoTaxa:'REEMBOLSO DE GUIAS',ano:'EXERCÍCIOS ANTERIORES',venda:'VENDA A-123',quadra:'12A',lote:'01-B',loteamento:'LOTEAMENTO DE TESTE'});
assert.match(textual[0].text,/REEMBOLSO DE GUIAS EXERCÍCIOS ANTERIORES/);assert.match(textual[0].text,/VENDA Nº VENDA A-123/);assert.match(textual[0].text,/QUADRA 12A LOTE 01-B/);
assert.equal(finalCommentText('CLIENTE: CLIENTE TESTE\nVENDA: [VENDA]\nQUADRA 12 LOTE [lote]\nVALOR: R$ 2.052,21'),'CLIENTE: CLIENTE TESTE\nQUADRA 12\nVALOR: R$ 2.052,21');
assert.equal(finalCommentText('VENDA: [VENDA] - CLIENTE: MARIA - LOTE: [não informado]'),'CLIENTE: MARIA');
assert.equal(finalCommentText('VALOR: 0\nPOSSUI BENFEITORIA - NAO'),'VALOR: 0\nPOSSUI BENFEITORIA - NAO');
assert.equal(finalCommentText('VALOR DOC. [PGTO_NUMNF] - [PGTO_NOMEFORNECEDOR] REF. QD [quadra] LT 01',true),'VALOR DOC. [PGTO_NUMNF] - [PGTO_NOMEFORNECEDOR] REF. LT 01');
const task={id:'partial',category:'Distrato Unilateral',clientName:'CLIENTE TESTE',quadra:'17',lote:'34',auditLogs:[]} as unknown as ProcessTask;
const payment=generatePaymentComment(task);assert.doesNotMatch(payment,/NÃO INFORMAD|S\/N|A DEFINIR|IDENIZACAO|EM 1/,'Unknown document/property/amount/schedule never become invented payment facts');
const partialBank=generatePaymentComment({...task,agreementData:{hasLawyerFeesOutsideAgreement:true,lawyerBankDetails:{beneficiaryName:'ADVOGADO TESTE'},secondBeneficiaryBankDetails:{beneficiaryName:'SEGUNDO FAVORECIDO'}}} as ProcessTask);
assert.match(partialBank,/ADVOGADO TESTE/);assert.match(partialBank,/SEGUNDO FAVORECIDO/);assert.doesNotMatch(partialBank,/PARCELA\(S\)|TRANSFERÊNCIA BANCÁRIA|CONFORME HOMOLOGAÇÃO|S\/AG|S\/CC/);
assert.match(payment,/CLIENTE TESTE/);assert.match(payment,/QUADRA 17 LOTE 34/);
assert.doesNotMatch(generateOfficialAdministrativeComment(task),/CLIENTE INADIMPLENTE DESDE/);
assert.equal(withAdministrativeDefaultingDate(task,'CLIENTE INADIMPLENTE DESDE: NÃO INFORMADA — PREENCHA A DATA NO CADASTRO\nCUSTAS: R$ 12,34'),'CUSTAS: R$ 12,34');
assert.equal(withAdministrativeDefaultingDate(task,'CLIENTE INADIMPLENTE DESDE: 10/10/2025'),'CLIENTE INADIMPLENTE DESDE: 10/10/2025','Do not erase historical facts manually written in an existing comment');
const html=renderToStaticMarkup(<MunicipalTitleFeeGenerator userId="blank-test"/>);
assert.match(html,/Campos não preenchidos são omitidos/);
assert.equal((html.match(/>Copiar texto<\/button>/g)||[]).length,3,'Os três textos continuam disponíveis para cópia');
assert.match(html,/>Copiar nome do arquivo<\/button>/);
assert.match(html,/<button[^>]*disabled=""[^>]*>Salvar todos os 4 textos no processo<\/button>/,'Sem processo selecionado, o salvamento conjunto fica desabilitado');
console.log('Comentários finais: cenário parcial, período de anos, ausência por campo, zero explícito, inválidos, modelos, documentos e valores desconhecidos omitidos, histórico e tokens contábeis preservados OK.');

assert.equal(finalCommentText('MOTIVO DO CANCELAMENTO RELATADO PELO CLIENTE: NAO INFORMADO — PREENCHER NO SISTEMA.'),'MOTIVO DO CANCELAMENTO RELATADO PELO CLIENTE: NAO INFORMADO — PREENCHER NO SISTEMA.');
assert.equal(finalCommentText('[DATA DA VISTORIA] — PREENCHER NO SISTEMA.'),'DATA DA VISTORIA: NAO INFORMADO — PREENCHER NO SISTEMA.');
assert.equal(finalCommentText('PREENCHER NO SISTEMA.'),'');
