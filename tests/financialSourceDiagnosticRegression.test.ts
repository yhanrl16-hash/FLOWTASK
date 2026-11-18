import assert from 'node:assert/strict';
import type {ProcessTask} from '../src/types';
import {optionalIptuPeriod,administrativeChargeSummary,normalizeIptuCalculationDay} from '../src/utils/administrativeCharges';
import {buildFinancialSummary} from '../src/utils/financialSummary';
import {auditRefundOrigin} from '../src/utils/financialSourceReconciliation';
import {confirmedDistratoCommentValues} from '../src/utils/distratoCommentValues';
import {generateOfficialAdministrativeComment} from '../src/utils/officialProcessComment';
import {buildProcessDiagnosticLog} from '../src/utils/processDiagnosticLog';
import {readFileSync} from 'node:fs';

// Dados fictícios de TESTE para reproduzir apenas os valores do diagnóstico,
// sem transferir nomes, CPF, caminho, empreendimento ou demais dados do usuário.
const task={
 id:'fixture-refund-legacy',
 processNumber:'TEST-LEGACY',
 category:'Distrato Unilateral',
 clientId:'TESTE',clientName:'CLIENTE TESTE',
 quadra:'01',lote:'02',loteamento:'EXEMPLO',
 customFields:{'Nº DE PARCELAS':'3','Obra':'P2','Cód. obra':'PG2'},
 adminCancellationData:{
  refundBaseAmount:3041.53,inspectionCost:153.9,
  iptuPendingAmount:0,iptuBaseValue:0,iptuAdminRate:0,
  calculationDate:'2026-11-14T12:03',iptuRevenueItems:[],
  refundInstallmentsCount:0,iptuPaymentAmount:1360.24,hasIptuPayment:true,
  importedFinancials:{basis:'versão antiga',provisioned:1445.73},
 },
 distratoData:{
  paidPrincipalAmount:4809.72,contractInterestAmount:1135.09,
  monetaryCorrectionAmount:137.70,additionAmount:0.63,
  discountAmount:0.08,retentionPercentage:50,
  totalPaidAmount:6083.06,calculatedRetentionAmount:3041.53,
  outstandingIptuAmount:1441.90,outstandingSaleCostsAmount:153.9,
  totalToReceive:1445.73,
 },
} as unknown as ProcessTask;

assert.equal(normalizeIptuCalculationDay('2026-11-14T12:03'),'2026-11-14');
assert.equal(normalizeIptuCalculationDay('2026-11-14'),'2026-11-14');
assert.equal(normalizeIptuCalculationDay('2026-02-30T12:03'),'');
assert.equal(normalizeIptuCalculationDay('2026-11-14T99:99'),'');
const dateCalc=optionalIptuPeriod('2026-11-14T12:03',0,0);
assert.equal(dateCalc.error,'','Datetime-local válido não deve gerar erro de data');
assert.equal(dateCalc.daysElapsed,318,'Data de cálculo tem 318 dias desde 01/01, inclusivamente');
assert.equal(dateCalc.calcDateFormatted,'14/11/2026');
assert.ok(optionalIptuPeriod('2026-02-30T12:03',360,10).error);

const aggregate=administrativeChargeSummary({
 calculationDate:'2026-11-14T12:03',iptuPendingAmount:1441.90,
 iptuBaseValue:0,iptuRevenueItems:[],
});
assert.equal(aggregate.legacyIptuAmount,1441.9,
 'Data isolada não apaga o débito agregado legado sem rubricas anuais');
assert.equal(aggregate.unverifiedLegacyIptu,true);
assert.equal(aggregate.iptuAmount,0,'Agregado não verificado não vira débito automaticamente');
assert.equal(administrativeChargeSummary({
 calculationDate:'2026-11-14T12:03',iptuPendingAmount:1441.9,
 iptuBaseValue:0,iptuRevenueItems:[],legacyIptuConfirmed:true,
}).iptuAmount,1441.9,'Débito agregado somente após confirmação expressa');

const financial=buildFinancialSummary(task);
assert.equal(financial.totalPaid,6083.06);
assert.equal(financial.retained,3041.53);
assert.equal(financial.provisioned,2887.63,
 'Não alterar valor persistido/calculado automaticamente apenas por detectar origem divergente');
assert.equal(financial.allocationRows[0].amount,0,'IPTU de origem permanece sem confirmação');
const sourceNet=confirmedDistratoCommentValues(task);
assert.equal(sourceNet?.provisioned,1445.73,
 'Fonte de distrato possui cálculo internamente consistente');
assert.equal(sourceNet?.iptu,1441.90);
const diff=auditRefundOrigin(task);
assert.equal(diff?.sourceProvisioned,1445.73);
assert.equal(diff?.calculatedProvisioned,2887.63);
assert.equal(diff?.difference,1441.90);
assert.equal(diff?.missingOriginalIptu,true);
assert.equal(auditRefundOrigin({
 ...task,distratoData:{...task.distratoData!,totalToReceive:200},
}),null,'Origem incoerente não pode ser apresentada como referência confiável');
assert.equal(task.adminCancellationData?.iptuPendingAmount,0,'Auditoria não modifica campos originais');

const comment=generateOfficialAdministrativeComment(task);
assert.match(comment,/IPTU INFORMADO NA TELA DE DISTRATO: R\$ 1\.441,90/);
assert.doesNotMatch(comment,/PARA ESSE DISTRATO NÃO HÁ IPTU EM ABERTO/);
assert.match(comment,/^PROVISIONADO: R\$ 2\.887,63$/m,'Comentário usa somente saldo líquido calculado');
assert.doesNotMatch(comment,/PROVISIONADO:.*DIVERGE/,'Divergências são apresentadas na auditoria, não no resultado do provisionado');

const diagnostic=buildProcessDiagnosticLog(task);
for(const expected of [
 'DIVERGÊNCIA FINANCEIRA ENTRE TELAS','IPTU DE ORIGEM NÃO CONCILIADO',
 'PARCELAMENTO: origem CSV informa 3 parcela(s)',
 'OBRA: código da origem P2 difere do cadastro atual PG2',
 'IPTU: pagamento previsto','Contagem IPTU: 318 dias corridos',
])assert.ok(diagnostic.includes(expected),expected);
assert.ok(!diagnostic.includes('Cálculo IPTU: Data de cálculo inválida.'));

const adminForm=readFileSync('src/components/CancelamentoAdminTab.tsx','utf8');
assert.match(adminForm,/wasteFeeProportionalAmount: wasteFeeProportional,/,
 'Manter o valor legado de lixo que o formulário está mostrando');
assert.doesNotMatch(adminForm,/wasteFeeProportionalAmount: wasteFeeCalc\.proportionalAmount,/,
 'Não sobrescrever o valor de lixo histórico no salvamento');
assert.match(adminForm,/const invalidRefund=refundBalance\.accountingBalance<0/,
 'O alerta deve verificar diferença contábil negativa antes de limitar o provisionado a zero');
console.log('Auditoria financeira: data, IPTU legado, proveniência, restituição, parcelas, obra e comentários OK.');
