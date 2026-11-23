import assert from 'node:assert/strict';
import React from 'react';
import {renderToStaticMarkup} from 'react-dom/server';
import {GENERATOR_COMMENT_MODELS,generatorModelDefault} from '../src/utils/generatorCommentCatalog';
import {FINANCIAL_COMMENT_TEMPLATES} from '../src/utils/financialCommentTemplates';
import {CommentGeneratorView} from '../src/components/CommentGeneratorView';
import {StructuredFinancialCommentGenerator} from '../src/components/StructuredFinancialCommentGenerator';
import {
 STRUCTURED_COMMENT_MODEL_IDS,isStructuredCommentModel,structuredCommentTemplate,
 structuredCommentKeys,structuredCommentGroups,buildStructuredComment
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
assert.match(complete.text,/Parc\. 1: 25\/10\/2026 de 535,24/);
assert.match(complete.text,/Parc\. 5: 25\/12\/2028 de 388,22/);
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
