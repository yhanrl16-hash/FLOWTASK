import assert from 'node:assert/strict';
import type {ProcessTask} from '../src/types';
import React from 'react';
import {renderToStaticMarkup} from 'react-dom/server';
import {GENERATOR_COMMENT_MODELS,generatorModelDefault} from '../src/utils/generatorCommentCatalog';
import {FINANCIAL_COMMENT_TEMPLATES} from '../src/utils/financialCommentTemplates';
import {CommentGeneratorView} from '../src/components/CommentGeneratorView';
import {StructuredFinancialCommentGenerator} from '../src/components/StructuredFinancialCommentGenerator';
import {
 STRUCTURED_COMMENT_MODEL_IDS,isStructuredCommentModel,structuredCommentTemplate,
 structuredCommentKeys,structuredCommentGroups,buildStructuredComment,structuredProcessCommentValues,buildCompactStructuredComment,structuredAccountingHistories
} from '../src/utils/structuredFinancialComments';

// MODELO DE COMENTARIOS.rtf: somente os padrões genéricos, sem dados pessoais,
// contratos, CPFs, datas e valores do cliente utilizado como exemplo.
assert.equal(STRUCTURED_COMMENT_MODEL_IDS.length,12,'11 modelos RTF e o complemento IPTU/LIXO já existente');
for(const [id,title] of GENERATOR_COMMENT_MODELS){
 assert.ok(isStructuredCommentModel(id),'Todo modelo financeiro deve ter formulário: '+id);
 const template=structuredCommentTemplate(id);
 assert.ok(template.length>40,'Modelo não pode ficar vazio: '+id);
 assert.ok(structuredCommentKeys(template).length>=1,'Cada modelo deve ter campos editáveis: '+id);
 const groups=structuredCommentGroups(template);
 assert.ok(groups.length>=1,'Os campos devem ser agrupados: '+id);
 assert.equal(new Set(groups.flatMap(group=>group.keys)).size,structuredCommentKeys(template).length,
  'Cada dado genérico deve ter apenas um campo: '+title);
}
assert.equal(FINANCIAL_COMMENT_TEMPLATES.length,11);
assert.ok(generatorModelDefault('all_history').includes('DEVOLUÇÃO DE VENDA CANCELADA'));
assert.ok(generatorModelDefault('taxes').startsWith('PGTO DE PREFEITURA MUNICIPAL DE'));
assert.ok(generatorModelDefault('sentence_history').includes('NATUREZA DO ACORDO'));
assert.ok(structuredCommentTemplate('iptu_lixo_nao_recuperavel').includes('IPTU E LIXO [ANO/PERÍODO]'));
assert.doesNotMatch(structuredCommentTemplate('iptu_lixo_nao_recuperavel'),/IPTU E LIXO 2026/);

const noRefundModel=buildStructuredComment({
 template:structuredCommentTemplate('iptu_lixo_nao_recuperavel'),
 edits:{'ANO/PERÍODO':'2023',paymentProcessNumber:'TESTE-PGTO-2026',paymentDate:'2026-11-23'},
});
assert.deepEqual(noRefundModel.missing,[]);
assert.deepEqual(noRefundModel.issues,[]);
assert.match(noRefundModel.text,/IPTU E LIXO 2023 NÃO RECUPERÁVEL/);
assert.match(noRefundModel.text,/DATA DE PAGAMENTO 23\/11\/2026/);
assert.match(noRefundModel.text,/PROC\. DE PGTO TESTE-PGTO-2026/);
const invalidPaymentDate=buildStructuredComment({
 template:structuredCommentTemplate('iptu_lixo_nao_recuperavel'),
 edits:{'ANO/PERÍODO':'2023',paymentProcessNumber:'TESTE',paymentDate:'2026-02-30'},
});
assert.ok(invalidPaymentDate.issues.some(msg=>msg.includes('Data de pagamento inválida')));

const rows=[
 ['2026-10-25','535,24'],['2026-10-25','318,59'],
 ['2026-11-25','615,78'],['2026-12-25','55,98'],['2028-12-25','388,22'],
].map(([dueDate,amount],i)=>({id:'row-'+i,dueDate,amount}));
const template=structuredCommentTemplate('unilateral_without');
const edits={
 'NOME DO TITULAR':'CLIENTE FICTÍCIO',
 'QUADRA':'04A','LOTE':'01','LOTEAMENTO':'EMPREENDIMENTO EXEMPLO',
 'VALOR TOTAL':'1.913,81',
};
const complete=buildStructuredComment({template,edits,installments:rows});
assert.deepEqual(complete.missing,[],'Comentários sem processo devem ser gerados a partir de campos preenchidos');
assert.deepEqual(complete.issues,[],'Parcelas que fecham com o total não geram alertas');
assert.match(complete.text,/NO VALOR DE R\$ 1\.913,81 \(MIL NOVECENTOS E TREZE REAIS E OITENTA E UM CENTAVOS\)/);
assert.match(complete.text,/EM 5 \(CINCO\) PARCELA\(S\)/);
assert.match(complete.text,/PARC\. 1: 25\/10\/2026 DE R\$ 535,24/);
assert.match(complete.text,/PARC\. 5: 25\/12\/2028 DE R\$ 388,22/);
assert.doesNotMatch(complete.text,/GABRIEL|U2 EMPREENDIMENTOS|078\.419/,'Nada do exemplo RTF pode estar fixado');

const absent=buildStructuredComment({template,edits:{}});
assert.ok(absent.missing.includes('NOME DO TITULAR'));
assert.ok(absent.text.includes('[NOME DO TITULAR]'),'Campos ausentes não são preenchidos com dados fictícios');
const invalid=buildStructuredComment({template,edits,installments:[
 ...rows.slice(0,4),{...rows[4],amount:'388,23'}
]});
assert.ok(invalid.issues.some(msg=>msg.includes('não confere')),'R$ 0,01 de diferença precisa ser detectado');
const missingDate=buildStructuredComment({template,edits,installments:[{...rows[0],dueDate:''}]});
assert.ok(missingDate.issues.some(msg=>msg.includes('vencimento')));
const manualMoney=buildStructuredComment({template,edits:{...edits,'VALOR TOTAL':'918,62'}});
assert.match(manualMoney.text,/R\$ 918,62 \(NOVECENTOS E DEZOITO REAIS E SESSENTA E DOIS CENTAVOS\)/,
 'Editar o valor atualiza o extenso sem depender do processo');
const customExtenso=buildStructuredComment({template,edits:{...edits,'VALOR POR EXTENSO':'TEXTO REVISADO'}});
assert.ok(customExtenso.text.includes('(TEXTO REVISADO)'),'Campo por extenso permanece editável quando solicitado');
const source={...edits,'VALOR TOTAL':'100,00'};
const manual=buildStructuredComment({template,automatic:source,edits:{'VALOR TOTAL':'250,00'}});
assert.match(manual.text,/R\$ 250,00 \(DUZENTOS E CINQUENTA REAIS\)/);
assert.equal(source['VALOR TOTAL'],'100,00','Nenhum dado do processo pode ser reescrito');

// Base pós-retenção distinta do saldo líquido; datas lidas das alocações.
const grossTask={
 category:'Distrato Unilateral',
 distratoData:{paidPrincipalAmount:12000,totalPaidAmount:12000,retentionPercentage:25,calculatedRetentionAmount:3000,outstandingIptuAmount:1250.25,outstandingSaleCostsAmount:750.75,totalToReceive:6999},
 paymentAllocations:{
  iptu:{paymentDate:'2027-02-03',paymentProcessNumber:'P1'},
  costs:{paymentDate:'2027-02-04',paymentProcessNumber:'P2'},
  provisioned:{paymentDate:'2027-03-05',paymentProcessNumber:'P3'}
 },
} as unknown as ProcessTask;
const initial=JSON.stringify(grossTask);
const gross=structuredProcessCommentValues(grossTask,'unilateral_with');
assert.equal(gross.fields['VALOR TOTAL'],'9.000,00');
assert.equal(gross.fields['VALOR POR EXTENSO'],'NOVE MIL REAIS');
assert.equal(gross.fields['DESCRIÇÃO DAS PARCELAS'],'PARC. 1: 03/02/2027 DE R$ 1.250,25 - PARC. 2: 04/02/2027 DE R$ 750,75 - PARC. 3: 05/03/2027 DE R$ 6.999,00');
assert.equal(gross.fields['QUANTIDADE'],'3');
assert.equal(gross.notice,undefined);
assert.equal(JSON.stringify(grossTask),initial);
const undated=structuredProcessCommentValues({...grossTask,paymentAllocations:{...grossTask.paymentAllocations,costs:{paymentDate:'',paymentProcessNumber:'P2'}}},'unilateral_with');
assert.match(undated.fields['DESCRIÇÃO DAS PARCELAS'],/PARC\. 2: DATA NÃO INFORMADA DE R\$ 750,75/);
assert.ok(undated.notice);
const unknown=structuredProcessCommentValues({category:'Distrato Bilateral'} as ProcessTask,'refund_with');
assert.equal(unknown.fields['VALOR TOTAL'],'');
assert.ok(unknown.notice);
const judicial=structuredProcessCommentValues({category:'Acordo Jurídico',agreementData:{netAmountToReceive:500}} as ProcessTask,'sentence_payment');
assert.equal(judicial.fields['VALOR TOTAL'],'500,00');

// O estúdio não reutiliza extensos manuais antigos e não insere quebras.
const compact=buildCompactStructuredComment({
 template:'VALOR R$ [VALOR TOTAL] ([VALOR POR EXTENSO])\r\nEM [QUANTIDADE] ([QUANTIDADE POR EXTENSO])\n[DESCRIÇÃO DAS PARCELAS]',
 automatic:{'VALOR TOTAL':'125,00','QUANTIDADE':'99','VALOR POR EXTENSO':'ERRADO'},
 edits:{'VALOR POR EXTENSO':'ANTIGO','QUANTIDADE':'999','QUANTIDADE POR EXTENSO':'ANTIGO','DESCRIÇÃO DAS PARCELAS':'ANTIGO'},
 installments:[{id:'p1',number:1,dueDate:'2027-02-05',amount:'100,00'},{id:'p2',number:2,dueDate:'2027-02-06',amount:'25,00'}]
});
assert.deepEqual(compact.issues,[]);
assert.deepEqual(compact.missing,[]);
assert.doesNotMatch(compact.text,/[\r\n\u2028\u2029]|ANTIGO|ERRADO/);
assert.match(compact.text,/CENTO E VINTE E CINCO REAIS/);
assert.match(compact.text,/EM 2 \(DOIS\)/);
assert.match(compact.text,/PARC\. 1: 05\/02\/2027 DE R\$ 100,00 - PARC\. 2: 06\/02\/2027 DE R\$ 25,00/);
assert.equal(gross.installments?.length,3);
assert.deepEqual(gross.installments?.map(row=>row.purpose),['IPTU / Taxas','Custas','Restituição']);
assert.equal(gross.installments?.[1].dueDate,'2027-02-04');
assert.equal(undated.installments?.[1].dueDate,'');
const linkedHtml=renderToStaticMarkup(<StructuredFinancialCommentGenerator model="unilateral_with"
 modelLabel="RESTITUIÇÃO UNILATERAL COM IPTU/TAXAS" userId="test-compact" task={{...grossTask,id:'synthetic',processNumber:'TEST-01'}}/>);
assert.match(linkedHtml,/ft-simulation-compact-studio/);
assert.match(linkedHtml,/lg:grid-cols-\[minmax\(0,3fr\)_minmax\(0,2fr\)\]/);
assert.match(linkedHtml,/aria-label="Vencimento da parcela 1"/);
assert.match(linkedHtml,/aria-label="Valor da parcela 2"/);
assert.doesNotMatch(linkedHtml,/<(?:input|textarea)[^>]*aria-label="Valor por extenso"/);
assert.doesNotMatch(linkedHtml,/<(?:input|textarea)[^>]*aria-label="Quantidade por extenso"/);
assert.doesNotMatch(linkedHtml,/<(?:input|textarea)[^>]*aria-label="Descrição das parcelas e vencimentos"/);
assert.match(linkedHtml,/ft-compact-comment-preview[^"\n]*whitespace-pre-wrap/);
assert.ok(linkedHtml.includes('Automático · texto completo'));

const html=renderToStaticMarkup(<StructuredFinancialCommentGenerator model="refund_with"
 modelLabel="RESTITUIÇÃO COM IPTU" userId="test-no-process"/>);
assert.match(html,/Modo independente: nenhum processo vinculado/);
assert.match(html,/aria-label="QUADRA"/);
assert.match(html,/aria-label="NOME DO\(S\) TITULAR\(ES\)"/);
assert.ok(html.includes('aria-label="Parcelas destinadas ao IPTU/taxas"'));
assert.match(html,/Parcelas individuais — valor e vencimento/);
assert.match(html,/>\+ Adicionar parcela<\/button>/);
assert.match(html,/disabled=""[^>]*>Copiar comentário<\/button>/,'Só copiar texto completo');
assert.doesNotMatch(html,/>Salvar comentário no processo<\/button>/,'Sem vínculo não há escrita Firestore');
assert.doesNotMatch(html,/Texto manual do comentário selecionado/,'Não substituir formulário por editor integral');
const selector=renderToStaticMarkup(<CommentGeneratorView userId="test-struct" tasks={[]}/>);
assert.match(selector,/Sem processo — preenchimento independente/);
assert.match(selector,/Formulário estruturado do comentário/,'O modo independente deve aparecer por padrão para usuários novos');
console.log('11 modelos RTF + IPTU/LIXO: campos isolados, sem vínculo, extenso, datas, parcelas, soma e segurança OK.');

 // A base de R$ 477,53 é integralmente destinada a encargos.
 // Custas de origem são R$ 980,26, mas somente R$ 183,88 estão programados.
 const zeroRefundTask={...grossTask,id:'zero-refund-fixture',
 clientName:'CLIENTE FICTÍCIO',quadra:'15',lote:'57',loteamento:'EMPREENDIMENTO EXEMPLO',
 distratoData:{paidPrincipalAmount:955.06,contractInterestAmount:0,monetaryCorrectionAmount:0,additionAmount:0,discountAmount:0,assignmentOfRightsAmount:0,totalPaidAmount:955.06,retentionPercentage:50,calculatedRetentionAmount:477.53,outstandingIptuAmount:293.65,outstandingSaleCostsAmount:980.26,totalToReceive:0},
 adminCancellationData:{refundBaseAmount:477.53,iptuPendingAmount:293.65,legacyIptuConfirmed:true,cartorioCostsAmount:980.26,refundInstallmentsCount:3,refundInstallmentAmount:100,refundFirstDueDate:'2027-03-05'},
 paymentAllocations:{iptu:{amount:293.65,paymentDate:'2026-12-09',paymentProcessNumber:''},costs:{amount:183.88,paymentDate:'2027-01-11',paymentProcessNumber:''},provisioned:{amount:0,paymentDate:'',paymentProcessNumber:''}}
 } as unknown as ProcessTask;
 const zeroBefore=JSON.stringify(zeroRefundTask);
 const zeroDistribution=structuredProcessCommentValues(zeroRefundTask,'unilateral_with');
 assert.equal(zeroDistribution.admZeroRefund,true);
 assert.equal(zeroDistribution.fields['VALOR TOTAL'],'477,53');
 assert.equal(zeroDistribution.fields['QUANTIDADE'],'2');
 assert.equal(zeroDistribution.fields['QUANTIDADE POR EXTENSO'],'DOIS');
 assert.equal(zeroDistribution.fields['DESCRIÇÃO DAS PARCELAS'],'PARC. 1: 09/12/2026 DE R$ 293,65 - PARC. 2: 11/01/2027 DE R$ 183,88');
 assert.equal(zeroDistribution.fields['PARCELAS DESTINADAS AO TITULAR'],'R$ 0,00');
 assert.match(zeroDistribution.fields['PARCELAS DESTINADAS AO IPTU/TAXAS'],/CUSTAS: R\$ 183,88/);
 assert.deepEqual(zeroDistribution.installments?.map(p=>[p.purpose,p.amount]),[['IPTU / Taxas','293,65'],['Custas','183,88']]);
 const zeroPreview=buildCompactStructuredComment({template:structuredCommentTemplate('unilateral_with'),automatic:{...zeroDistribution.fields,'ANO/PERÍODO':'2026'},installments:zeroDistribution.installments});
 assert.equal(zeroPreview.issues.length,0);
 assert.ok(!zeroPreview.missing.includes('PARCELAS DESTINADAS AO TITULAR'));
 assert.match(zeroPreview.text,/SEM RESTITUIÇÃO AO TITULAR/);
 assert.doesNotMatch(zeroPreview.text,/A SER RESTITUÍDO APÓS SOLICITAÇÃO DO CLIENTE/);
 const zeroBank=buildStructuredComment({template:structuredCommentTemplate('refund_with'),automatic:{...zeroDistribution.fields,'ANO/PERÍODO':'2026'},installments:zeroDistribution.installments});
 assert.ok(!zeroBank.missing.includes('DADOS BANCÁRIOS'));
 assert.doesNotMatch(zeroBank.text,/ATRAVÉS DE TRANSFERÊNCIA BANCÁRIA/);
 const zeroHtml=renderToStaticMarkup(<StructuredFinancialCommentGenerator model="unilateral_with" modelLabel="TESTE" userId="test-zero" task={zeroRefundTask}/>);
 assert.match(zeroHtml,/Parcelas sincronizadas com o Cancelamento ADM/);
 assert.doesNotMatch(zeroHtml,/>\+ Adicionar parcela<\/button>/);
 assert.equal(JSON.stringify(zeroRefundTask),zeroBefore);

const historyFields={'QUADRA':'15','LOTE':'57','LOTEAMENTO':'CAMPO BELLO (ICONE)'};
for(const model of ['unilateral_with','unilateral_without','refund_with','refund_without','amort_with','amort_without']){
 const result=structuredAccountingHistories(model,historyFields);
 assert.equal(result.length,2);
 assert.ok(result.every(h=>h.ready));
 assert.equal(result[0].content,'VALOR DOC. [pgto_NumNF] - [pgto_NomeFornecedor] REF. DISTRATO DE VENDA CANCELADA QUADRA 15 LOTE 57 LOTEAMENTO CAMPO BELLO (ICONE)');
 assert.equal(result[1].content,'PGTO DOC. [pgto_NumNF] - [pgto_NomeFornecedor] REF. DISTRATO DE VENDA CANCELADA QUADRA 15 LOTE 57 LOTEAMENTO CAMPO BELLO (ICONE)');
}
assert.ok(structuredAccountingHistories('refund_with',{}).every(h=>!h.ready));
assert.deepEqual(structuredAccountingHistories('sentence_payment',historyFields),[]);
assert.deepEqual(structuredAccountingHistories('taxes',historyFields),[]);
assert.match(linkedHtml,/Históricos contábeis complementares/);
assert.match(linkedHtml,/Copiar os dois históricos/);
assert.match(linkedHtml,/\[pgto_NumNF\] - \[pgto_NomeFornecedor\]/);
