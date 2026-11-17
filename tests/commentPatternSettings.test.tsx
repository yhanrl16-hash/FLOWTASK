import assert from 'node:assert/strict';
import React from 'react';
import {renderToStaticMarkup} from 'react-dom/server';
import type {ProcessTask} from '../src/types';
import {FINANCIAL_COMMENT_TEMPLATES,financialCommentValues,renderFinancialComment} from '../src/utils/financialCommentTemplates';
import {GENERATOR_COMMENT_MODELS,generatorModelDefault} from '../src/utils/generatorCommentCatalog';
import {MUNICIPAL_TEMPLATE_CATALOG,buildMunicipalFeeOutputs,defaultMunicipalFeeValues,renderMunicipalFeeTemplate} from '../src/utils/municipalTransferFee';
import {CommentPatternSettings} from '../src/components/CommentPatternSettings';
import {DEFAULT_ADVANCED_SETTINGS,validCommentOverrides,renderConfiguredTemplate} from '../src/services/advancedSettings';
import {finalCommentText} from '../src/utils/finalCommentText';

assert.equal(FINANCIAL_COMMENT_TEMPLATES.length,11);
assert.equal(GENERATOR_COMMENT_MODELS.length,12);
for(const item of FINANCIAL_COMMENT_TEMPLATES){
 assert.ok(item.template.includes('[QUADRA]'),item.title+' deve utilizar quadra genérica');
 assert.ok(item.template.includes('[LOTE]'),item.title+' deve utilizar lote genérico');
 assert.doesNotMatch(item.template,/LEIDIANE|048\.570\.411|5\.775,28|PORANGATU\/GO|QUADRA 50 LOTE 55/i,'Não fixar dados de clientes ou exemplos');
}
const pairs=['1','2','3','4','5','6','7','8','9','10','11'];
for(let i=0;i<pairs.length;i++){
 assert.equal(generatorModelDefault(GENERATOR_COMMENT_MODELS[i][0]),FINANCIAL_COMMENT_TEMPLATES.find(row=>row.id===pairs[i])?.template);
}
const sample={
 id:'test-1',category:'Distrato Unilateral',processNumber:'PROC-1',
 clientName:'CLIENTE EXEMPLO',clientDoc:'00000000000',quadra:'22',lote:'07',
 loteamento:'LOTEAMENTO DE EXEMPLO',payment:{amount:5775.28},
 adminCancellationData:{refundInstallmentsCount:3,iptuYearsDescription:'2024 A 2026'},
} as unknown as ProcessTask;
const iptuModelId='iptu_lixo_nao_recuperavel';
assert.equal(GENERATOR_COMMENT_MODELS.find(([key])=>key===iptuModelId)?.[1],'IPTU/LIXO NÃO RECUPERÁVEL — SEM VALORES A RECEBER');
const iptuTemplate=generatorModelDefault(iptuModelId);
assert.equal(iptuTemplate,"TITULAR SEM VALORES A RECEBER\n\nPAGAMENTO DE IPTU E LIXO 2026 NÃO RECUPERÁVEL\n\nPROC. DE PGTO [paymentProcessNumber]\n\nDATA DE PAGAMENTO [paymentDate]\n\nPROCESSO ENCAMINHADO PARA ARQUIVO");
const iptuExample={...sample,paymentProcessNumber:'11440 e 11441',paymentDate:'2026-11-25'};
const iptuOutput=finalCommentText(renderConfiguredTemplate(iptuTemplate,iptuExample,DEFAULT_ADVANCED_SETTINGS));
assert.ok(iptuOutput.includes('PROC. DE PGTO 11440 e 11441'));
assert.ok(iptuOutput.includes('DATA DE PAGAMENTO 25/11/2026'));
assert.match(iptuOutput,/PROCESSO ENCAMINHADO PARA ARQUIVO/);
const withoutPayment=finalCommentText(renderConfiguredTemplate(iptuTemplate,sample,DEFAULT_ADVANCED_SETTINGS));
assert.ok(!withoutPayment.includes('PROC. DE PGTO')&&!withoutPayment.includes('DATA DE PAGAMENTO'),'Não inventar dados de pagamento de outros processos');
const values=financialCommentValues(sample);
const rendered=renderFinancialComment(FINANCIAL_COMMENT_TEMPLATES[4].template,values);
assert.match(rendered.text,/CLIENTE EXEMPLO/);
assert.match(rendered.text,/QUADRA 22 LOTE 07/,'Os modelos contábeis seguem a redação do roteiro de distrato');
assert.match(rendered.text,/R\$ 5\.775,28/);
assert.match(rendered.text,/CINCO MIL|cinco mil/i);
assert.doesNotMatch(rendered.text,/LEIDIANE|JARDIM EUROPA PORANGATU/);
assert.equal(MUNICIPAL_TEMPLATE_CATALOG.length,4);
const municipalValues={...defaultMunicipalFeeValues(sample),fornecedor:'PREFEITURA EXEMPLO',valor:'46,10',descricaoTaxa:'IPTU',ano:'2026'};
const output=buildMunicipalFeeOutputs(municipalValues,[{nome:'PREFEITURA EXEMPLO',uf:''}],{
 aPagar:'[TEXTO_PADRAO] | [VALOR_FORMATADO] ([VALOR_POR_EXTENSO])',
});
assert.match(output[1].text,/VALOR DOC\. \[PGTO_NUMNF\]/);
assert.match(output[1].text,/46,10/);
assert.match(output[1].text,/QUARENTA E SEIS REAIS E DEZ CENTAVOS/);
assert.equal(renderMunicipalFeeTemplate('[PGTO_NUMNF]', '', municipalValues),'[PGTO_NUMNF]');
assert.deepEqual(validCommentOverrides({abc:'texto',def:4}),{abc:'texto'});
const settings=structuredClone(DEFAULT_ADVANCED_SETTINGS);
const html=renderToStaticMarkup(<CommentPatternSettings settings={settings} setSettings={()=>{}} tasks={[sample]} isAdmin={true} onSave={()=>{}}/>);
assert.match(html,/Editar cada padrão de comentário/);
assert.match(html,/Salvar padrões de comentários/);
assert.match(html,/Padrão de comentário para editar/);
console.log('Onze modelos genéricos, interpolação, valor por extenso e editor de padrões: OK.');
