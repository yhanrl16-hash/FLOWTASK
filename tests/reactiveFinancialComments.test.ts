import assert from 'node:assert/strict';
import type {ProcessTask} from '../src/types';
import {financialCommentValues,renderFinancialComment,moneyWords,FINANCIAL_COMMENT_TEMPLATES} from '../src/utils/financialCommentTemplates';
import {generateOfficialProcessComment,resolveOfficialProcessComment} from '../src/utils/officialProcessComment';

const base={
 id:'sync-test',category:'Distrato Unilateral',processNumber:'PROC-TESTE-1',
 clientName:'CLIENTE TESTE',quadra:'1',lote:'5',loteamento:'P4',
 adminCancellationData:{refundBaseAmount:1000,cartorioCostsAmount:50},
} as ProcessTask;
const before=financialCommentValues(base);
assert.equal(before['VALOR TOTAL'],'950,00');
assert.equal(before['VALOR POR EXTENSO'],'NOVECENTOS E CINQUENTA REAIS');

const changed={...base,adminCancellationData:{...base.adminCancellationData,cartorioCostsAmount:150}} as ProcessTask;
const after=financialCommentValues(changed);
assert.equal(after['VALOR TOTAL'],'850,00');
assert.equal(after['VALOR POR EXTENSO'],'OITOCENTOS E CINQUENTA REAIS');
assert.notEqual(before['VALOR TOTAL'],after['VALOR TOTAL']);
assert.match(renderFinancialComment('DEVOLUÇÃO NO VALOR DE R$ [VALOR TOTAL] ([VALOR POR EXTENSO]).',after).text,
 /R\$ 850,00 \(OITOCENTOS E CINQUENTA REAIS\)/);
assert.notEqual(generateOfficialProcessComment(base),generateOfficialProcessComment(changed));
assert.match(generateOfficialProcessComment(changed),/CUSTAS: R\$\s*150,00/);

const explicit={...changed,payment:{amount:700.15}} as ProcessTask;
const explicitValues=financialCommentValues(explicit);
assert.equal(explicitValues['VALOR TOTAL'],'850,00',
 'Uma quantia isolada de Pagamentos não pode substituir a restituição calculada no Resumo');
assert.equal(explicitValues['VALOR POR EXTENSO'],moneyWords(850));
assert.equal(explicit.payment?.amount,700.15,'O registro de pagamento original deve ser preservado');

const historical='COMENTÁRIO REVISADO POR UM OPERADOR: REEMBOLSO R$ 950,00.';
assert.equal(resolveOfficialProcessComment({...changed,generatedProcessComment:historical},generateOfficialProcessComment(changed)),historical,
 'Âncora: comentários históricos personalizados não podem ser sobrescritos automaticamente');
assert.ok(FINANCIAL_COMMENT_TEMPLATES.some(item=>item.template.includes('[VALOR TOTAL]')));
console.log('Valores financeiros automáticos reagindo a custas/restituição e histórico manual preservado OK.');
