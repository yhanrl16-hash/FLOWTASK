import assert from 'node:assert/strict';
import React from 'react';
import {renderToStaticMarkup} from 'react-dom/server';
import type {ProcessTask,AdministrativeCancellationData,SettlementAgreementData} from '../src/types';
import {generateOfficialProcessComment,generateOfficialAdministrativeComment,generateOfficialBilateralComment,generateOfficialJudicialComment,synchronizeAdministrativeCommentFinancials,resolveOfficialProcessComment,officialCommentIdentity,officialCommentBody} from '../src/utils/officialProcessComment';
import {generatePaymentComment,getGeneratedCommentsForTask} from '../src/utils/processCommentGenerator';
import {ProcessStandardCommentCard} from '../src/components/ProcessStandardCommentCard';
import {buildFinancialSummary} from '../src/utils/financialSummary';

const base={
 id:'test-1',taskName:'Cancelar contrato',processNumber:'ADM-1',clientId:'12345',clientName:'CLIENTE TESTE',
 clientDoc:'00000000000',quadra:'48',lote:'01',sublote:'A4',loteamento:'JARDIM TESTE II',enterprise:'',
} as ProcessTask;
const admin={
 ...base,category:'Distrato Unilateral' as const,
 adminCancellationData:{
  hasInspectionPhoto:true,hasImprovements:false,defaultingSinceDate:'2025-10-10',
  iptuYearsDescription:'2024 a 2026',wasteFeeYearsDescription:'2023 a 2026',
  cartorioCostsAmount:154.29,iptuPendingAmount:2287.74,legacyIptuConfirmed:true,iptuAndWasteTotalAmount:2287.74,provisionedRefundAmount:9453.96
 } as AdministrativeCancellationData
};
const administrative=generateOfficialProcessComment(admin);
assert.ok(administrative.startsWith('CONTRATO CANCELADO ADMINISTRATIVAMENTE'));
assert.ok(officialCommentIdentity(admin).startsWith('ID DO CLIENTE: 12345 - CLIENTE TESTE'));
assert.equal(officialCommentBody(admin,officialCommentIdentity(admin)+'\n'+administrative),administrative);
assert.ok(administrative.includes('CONTRATO CANCELADO ADMINISTRATIVAMENTE (INADIMPLENCIA)'));
assert.ok(!administrative.includes('ID DO CLIENTE:'));
for(const expected of [
 'POSSUI VISTORIA COM FOTO - SIM','POSSUI BENFEITORIA - NAO',
 'CLIENTE TEM VALOR A SER RESTITUIDO: SIM',
 'CLIENTE INADIMPLENTE DESDE: 10/10/2025',
 'DÉBITOS DE IPTU REF. 2024 A 2026',
 'ID CLIENTE: 12345 QUADRA 48 LOTE 01',
 'LOTEAMENTO JARDIM TESTE II (A4)',
 'VALORES','CUSTAS: R$ 154,29','R$ 2.287,74','PROVISIONADO: R$ 9.453,96'
 ])assert.ok(administrative.includes(expected),expected);
assert.ok(!administrative.includes('PROCESSO ENCAMINHADO'),'O comentário oficial/CAPYS não deve conter o status do processo');

assert.ok(!administrative.includes('MONTANTE BRUTO HISTÓRICO'));
assert.ok(!administrative.includes('RESUMO POR RECEITA'));
assert.equal(administrative.match(/PROVISIONADO:/g)?.length,1);
assert.equal(generateOfficialAdministrativeComment(admin),administrative);
assert.ok(!administrative.includes('LIXO REF.'),'Não anunciar taxa de lixo sem lançamento de valor');
const noIptuComment=generateOfficialAdministrativeComment({
 ...admin,
 adminCancellationData:{...admin.adminCancellationData,iptuPendingAmount:0,iptuAndWasteTotalAmount:0,iptuRevenueItems:[]}
} as ProcessTask);
assert.match(noIptuComment,/PARA ESSE DISTRATO NÃO HÁ IPTU EM ABERTO\./,'Informar explicitamente quando não houver IPTU em aberto');


const multipleDebts=generateOfficialAdministrativeComment({
 ...admin,adminCancellationData:{...admin.adminCancellationData,iptuRevenueItems:[
  {id:'iptu24',costTypeId:'iptu',description:'IPTU',year:2024,period:'2024',amount:100},
  {id:'iptu26',costTypeId:'iptu',description:'IPTU',year:2026,period:'2026',amount:100},
  {id:'waste24',costTypeId:'lixo',description:'Taxa de lixo',year:2024,period:'2024',amount:30},
  {id:'cip26',costTypeId:'cip',description:'CIP',year:2026,period:'2026',amount:20},
  {id:'cost25',costTypeId:'iptu-cost',description:'Custas de IPTU',year:2025,period:'2025',amount:10},
  {id:'zero',costTypeId:'cip',description:'CIP',year:2025,period:'2025',amount:0},
 ]}
} as ProcessTask);
assert.match(multipleDebts,/^DÉBITOS DE IPTU REF\. 2024, 2026$/m);
assert.match(multipleDebts,/^DÉBITOS DE LIXO REF\. 2024$/m);
assert.match(multipleDebts,/^DÉBITOS DE CIP REF\. 2026$/m);
assert.doesNotMatch(multipleDebts,/DÉBITOS DE CUSTAS/);

const consecutiveDebts=generateOfficialAdministrativeComment({
 ...admin,adminCancellationData:{...admin.adminCancellationData,iptuYearsDescription:'2026,2024,2025,2025,2028'}
} as ProcessTask);
assert.match(consecutiveDebts,/^DÉBITOS DE IPTU REF\. 2024 A 2026, 2028$/m);
const consecutiveRows=generateOfficialAdministrativeComment({
 ...admin,adminCancellationData:{...admin.adminCancellationData,iptuRevenueItems:[2026,2024,2025].map(year=>({
  id:String(year),costTypeId:'iptu',description:'IPTU',year,period:String(year),amount:100,
 }))}
} as ProcessTask);
assert.match(consecutiveRows,/^DÉBITOS DE IPTU REF\. 2024 A 2026$/m);

// Cadastro novo: a presença de data não significa que a foto está anexada ao sistema.
const photoMissing=generateOfficialAdministrativeComment({
 ...admin,
 customFields:{'Foto da vistoria no sistema':'Não'},
 adminCancellationData:{...admin.adminCancellationData,inspectionPhotoDate:'2026-10-10'}
} as ProcessTask);
assert.ok(photoMissing.includes('POSSUI VISTORIA COM FOTO - NAO'));
assert.ok(photoMissing.startsWith('CONTRATO CANCELADO ADMINISTRATIVAMENTE'));
const photoPresent=generateOfficialAdministrativeComment({
 ...admin,customFields:{'Foto da vistoria no sistema':'Sim'}
} as ProcessTask);
assert.ok(photoPresent.includes('POSSUI VISTORIA COM FOTO - SIM'));

const agreement={
 ...base,category:'Acordo Jurídico' as const,
 agreementData:{
  agreementAmount:10762.19,iptuWithheldAmount:3063.04,iptuPeriod:'2012 a 2022',
  netAmountToReceive:7699.15,installmentsCount:4,installmentAmount:1924.79,
  firstDueDate:'2026-10-15',
  applicantInstallments:[
   {number:1,amount:1924.79,dueDate:'2026-10-15'},
   {number:2,amount:1924.79,dueDate:'2026-11-15'},
   {number:3,amount:1924.79,dueDate:'2026-12-15'},
   {number:4,amount:1924.78,dueDate:'2027-01-15'}
  ],
  lawyerFeesAmount:769.91,hasLawyerFeesOutsideAgreement:true,
  lawyerInstallmentsCount:1,lawyerFirstDueDate:'2026-10-15',
  hasConstruction:false,hasIptuPayment:false,terminationReason:'69 - JR - DESISTENCIA DO LOTE'
 } as SettlementAgreementData
};
const judicial=generateOfficialProcessComment(agreement);
for(const expected of [
 'AUTORIZADO CANCELAMENTO DESTE CONTRATO - CONFORME ACORDO JUDICIAL.',
 'R$ 10.762,19','R$ 3.063,04','IPTU DE 2012 A 2022','R$ 7.699,15',
 'A SER PAGO EM 04 PARCELAS','PARCELA 4 DE R$ 1.924,78, COM VENCIMENTO EM 15/01/2027',
 'HONORARIOS ADVOCATICIOS','R$ 769,91','LOTE SEM CONSTRUÇÃO.',
 'PARA ESSE DISTRATO NAO HAVERA PAGAMENTO DE IPTU.',
 'MOTIVO DO CANCELAMENTO RELATADO PELO CLIENTE: 69 - JR - DESISTENCIA DO LOTE.'
 ])assert.ok(judicial.includes(expected),expected);
assert.ok(!judicial.includes('COMENTÁRIO PROC DE PAGAMENTO'),'The official judicial narrative cannot be a treasury comment');
assert.notEqual(judicial,generatePaymentComment(agreement));
assert.equal(getGeneratedCommentsForTask(agreement).processComment,judicial);
assert.equal(generateOfficialJudicialComment(agreement),judicial);
const equalJudicial=generateOfficialJudicialComment({...agreement,agreementData:{...agreement.agreementData,applicantInstallments:agreement.agreementData.applicantInstallments!.map(row=>({...row,amount:1924.79}))}});
assert.ok(equalJudicial.includes('04 PARCELAS DE R$ 1.924,79, COM VENCIMENTO EM 15/10/2026 E AS DEMAIS PARCELAS NO MESMO DIA DOS MESES SUBSEQUENTES.'));
assert.ok(equalJudicial.includes('R$ 7.699,15'),'Não alterar o valor líquido cadastrado para ajustar centavos');
assert.equal(judicial.match(/PROVISIONADO:/g),null);
const rendered=renderToStaticMarkup(<ProcessStandardCommentCard task={agreement}/>);
assert.ok(rendered.includes('Acordo Jurídico'),'Comentário exibe a categoria real do processo');
assert.ok(rendered.includes('AUTORIZADO CANCELAMENTO DESTE CONTRATO'));
assert.ok(rendered.includes('data-official-comment-identity="true"'));
assert.ok(rendered.includes('Copiar identificação da tarefa'));
assert.ok(rendered.includes('select-text'));
assert.ok(!rendered.includes('user-select:none'));
assert.ok(!judicial.includes('ID: 12345'));
assert.equal(officialCommentBody(agreement,judicial+'\n\nID: 12345 - CLIENTE TESTE - QD 48 LT 01 - JARDIM TESTE II.'),judicial);

const bilateral={
 ...base,category:'Distrato Bilateral' as const,
 distratoData:{totalToReceive:0},
 agreementData:{hasConstruction:false,hasIptuPayment:false,terminationReason:'80 - ADM - INCAPACIDADE FINANCEIRA'}
} as ProcessTask;
const reviewBlock='PENDÊNCIAS IDENTIFICADAS:\nEXTRATO DA COMISSÃO: ANEXAR DOCUMENTO.';
const dirtyReason={...bilateral,agreementData:{...bilateral.agreementData!,terminationReason:reviewBlock}};
assert.doesNotMatch(generateOfficialBilateralComment(dirtyReason),/PENDÊNCIAS IDENTIFICADAS|EXTRATO DA COMISSÃO/);
const mixedReason={...dirtyReason,agreementData:{...dirtyReason.agreementData,terminationReason:'Desistência do lote\n'+reviewBlock}};
const cleanBilateral=generateOfficialBilateralComment(mixedReason);
assert.match(cleanBilateral,/MOTIVO DO CANCELAMENTO RELATADO PELO CLIENTE: DESISTÊNCIA DO LOTE\./);
assert.doesNotMatch(cleanBilateral,/PENDÊNCIAS IDENTIFICADAS/);
const savedWithReview='AUTORIZADO CANCELAMENTO DESTE CONTRATO.\nMOTIVO DO CANCELAMENTO RELATADO PELO CLIENTE: '+reviewBlock;
assert.equal(officialCommentBody(bilateral,savedWithReview),'AUTORIZADO CANCELAMENTO DESTE CONTRATO.');
assert.equal(resolveOfficialProcessComment({...bilateral,generatedProcessComment:savedWithReview},''),'AUTORIZADO CANCELAMENTO DESTE CONTRATO.');

const bilateralText=generateOfficialProcessComment(bilateral);
for(const expected of [
 'AUTORIZADO CANCELAMENTO DESTE CONTRATO.',
 'LOTE SEM CONSTRUÇÃO.','NAO HA VALORES PARA SEREM RESTITUIDOS.',
 'PARA ESSE DISTRATO NAO HAVERA PAGAMENTO DE IPTU.',
 'MOTIVO DO CANCELAMENTO RELATADO PELO CLIENTE: 80 - ADM - INCAPACIDADE FINANCEIRA.'
])assert.ok(bilateralText.includes(expected),expected);
assert.equal(generateOfficialBilateralComment(bilateral),bilateralText);
assert.ok(!bilateralText.includes('ID DO CLIENTE:'));
assert.equal(officialCommentBody(admin,'OBSERVAÇÃO MANUAL: ID DO CLIENTE: 12345\n'+administrative),'OBSERVAÇÃO MANUAL: ID DO CLIENTE: 12345\n'+administrative);
assert.ok(!bilateralText.includes('POSSUI VISTORIA'),'Bilateral cannot require inspection');

// Unknown optional fields remain absent; never invent defaults or amounts.
const empty={...base,category:'Distrato Unilateral' as const};
const absent=generateOfficialProcessComment(empty);
assert.ok(!absent.includes('CLIENTE INADIMPLENTE DESDE:'),'Sem data, a linha não aparece');
assert.ok(!absent.includes('CLIENTE INADIMPLENTE DESDE: 10/10/2025'),'Não deve inventar data para cadastro sem informação');
assert.ok(!absent.includes('PROVISIONADO'));
assert.ok(!absent.includes('DÉBITOS DE IPTU REF.'));


// Regression: costs used in the comment must be the same cents as the
// installment allocation, including additional waste/inspection fees.
// A persisted provisioned amount from an earlier edit must not hide changes.
const costConsistency={
 ...base,category:'Distrato Unilateral' as const,
 adminCancellationData:{
  refundBaseAmount:5775.29,
  iptuPendingAmount:3639.40,
  legacyIptuConfirmed:true, // Caso de teste: IPTU histórico já conferido
  cartorioCostsAmount:472.23,
  wasteFeeProportionalAmount:0.04,
  provisionedRefundAmount:1663.66,
 } as AdministrativeCancellationData,
} as ProcessTask;
const costSummary=buildFinancialSummary(costConsistency);
const costComment=generateOfficialAdministrativeComment(costConsistency);
assert.equal(costSummary.allocationRows[1].amount,472.27);
assert.equal(costSummary.provisioned,1663.62);
assert.ok(costComment.includes('CUSTAS: R$ 472,27'),costComment);
assert.ok(costComment.includes('PROVISIONADO: R$ 1.663,62'),costComment);

const negativeProvisioned={...base,category:'Distrato Unilateral' as const,adminCancellationData:{
 refundBaseAmount:100,cartorioCostsAmount:200
}} as ProcessTask;
const negativeProvisionedComment=generateOfficialAdministrativeComment(negativeProvisioned);
assert.match(negativeProvisionedComment,/PROVISIONADO: R\$\s*0,00/,'Provisionado não deve ser negativo');
assert.doesNotMatch(negativeProvisionedComment,/PROVISIONADO: [-−]R\$/,'Não exibir pagamento negativo');
assert.match(negativeProvisionedComment,/CLIENTE TEM VALOR A SER RESTITUIDO: NAO/,'Sem saldo positivo não há restituição');

// Cost/revenue edits must update the displayed CAPYS preview without saving.
const reactive={...base,category:'Distrato Unilateral' as const,generatedProcessComment:'VALORES\nCUSTAS: R$ 10,00\nPROVISIONADO: R$ 90,00\nOBSERVACAO MANUAL: MANTER',adminCancellationData:{refundBaseAmount:1000,cartorioCostsAmount:25,costRevenueItems:[{id:'c1',description:'Notificação',period:'2026',amount:45,discountFromRefund:false}],additionalRevenues:[{id:'r1',description:'Taxa avulsa',period:'2026',amount:30,discountFromRefund:true}]}} as ProcessTask;
const updatedText=synchronizeAdministrativeCommentFinancials(reactive,reactive.generatedProcessComment!);
assert.match(updatedText,/CUSTAS: R\$\s*70,00/);
assert.doesNotMatch(updatedText,/OUTRAS RECEITAS:/,'Receita marcada para desconto integra custos, sem linha duplicada');
assert.match(updatedText,/PROVISIONADO: R\$\s*900,00/);
assert.match(updatedText,/OBSERVACAO MANUAL: MANTER/);
assert.doesNotMatch(updatedText,/CUSTAS: R\$ 10,00/);
// A versão editada e salva é autoritativa; não sofrerá recálculo automático.
const manualText='COMENTÁRIO REVISADO PARA CAPYS\nVALORES\nCUSTAS: R$ 10,00\nPROVISIONADO: R$ 90,00\nOBSERVAÇÃO MANUAL: MANTER.';
assert.equal(resolveOfficialProcessComment({...reactive,generatedProcessComment:manualText},updatedText),manualText);
const customHtml=renderToStaticMarkup(<ProcessStandardCommentCard task={{...reactive,generatedProcessComment:manualText}}/>);
assert.doesNotMatch(customHtml,/COMENTÁRIO REVISADO PARA CAPYS/,
 'Texto antigo não substitui a prévia recalculada');
assert.doesNotMatch(customHtml,/CUSTAS: R\$ 10,00/,
 'Custas antigas não podem ser exibidas como valor atual');
assert.match(customHtml,/CUSTAS: R\$\s*70,00/,
 'O valor calculado com o processo deve prevalecer');
assert.match(customHtml,/Textos personalizados antigos permanecem armazenados/,
 'Texto legado permanece guardado, mas não é a fonte de dados');
// Sem edição salva, os valores continuam atualizando automaticamente.
const noSaved={...reactive,generatedProcessComment:undefined};
const liveHtml=renderToStaticMarkup(<ProcessStandardCommentCard task={noSaved}/>);
assert.match(liveHtml,/CUSTAS: R\$\s*70,00/);
assert.doesNotMatch(liveHtml,/OUTRAS RECEITAS:/);
assert.match(liveHtml,/PROVISIONADO: R\$\s*900,00/);
// O processo conserva as versões personalizadas de tesouraria e contabilidade.
const otherModels={...reactive,generatedPaymentComment:'PAGAMENTO PERSONALIZADO',generatedFinancialComments:{'1':'CONTÁBIL PERSONALIZADO'}};
assert.equal(otherModels.generatedPaymentComment,'PAGAMENTO PERSONALIZADO');
assert.equal(otherModels.generatedFinancialComments['1'],'CONTÁBIL PERSONALIZADO');


const expenseSample={
 ...base,category:'Distrato Unilateral' as const,
 adminCancellationData:{
  refundBaseAmount:7803.64,
  cartorioCostsAmount:501.70,
  iptuPendingAmount:602.11,legacyIptuConfirmed:true,
  additionalRevenues:[{id:'other',description:'Outras custas do processo',
   amount:682.82,period:'',discountFromRefund:true}]
 }
} as ProcessTask;
const expenseComment=generateOfficialAdministrativeComment(expenseSample);
assert.match(expenseComment,/CUSTAS: R\$\s*501,70/,'Custas reproduzem somente a 2ª alocação; receita avulsa com desconto não vira custa');
assert.match(expenseComment,/IPTU EM ABERTO: R\$\s*602,11/,'IPTU é exclusivamente o saldo confirmado');
assert.doesNotMatch(expenseComment,/OUTRAS RECEITAS:/,'Valor já incluído em custas não pode aparecer duplicado');
assert.match(expenseComment,/PROVISIONADO: R\$\s*6\.017,01/,'Restituição não sofre uma segunda dedução na apresentação');
const iptuCostsInLedger={...expenseSample,adminCancellationData:{
 ...expenseSample.adminCancellationData!,
 iptuRevenueItems:[{id:'fee',costTypeId:'iptu-cost',description:'Custas de IPTU',
  period:'',year:2026,amount:35.47,calculationMode:'integral' as const,useCalculationDate:false}],
 calculationDate:'2026-11-12',iptuAdminRate:0,
 additionalRevenues:[]
}} as ProcessTask;
const feeComment=generateOfficialAdministrativeComment(iptuCostsInLedger);
assert.match(feeComment,/CUSTAS: R\$\s*501,70/,'Custas reproduzem somente a 2ª alocação; lançamento na ficha IPTU não é somado outra vez');
assert.doesNotMatch(feeComment,/IPTU EM ABERTO:/,'A custa IPTU sozinha não representa IPTU em aberto');

const withAdministrativeFee={...expenseSample,adminCancellationData:{
 ...expenseSample.adminCancellationData!,
 iptuAdminRate:10,
 calculationDate:'2026-11-12',
 iptuRevenueItems:[{id:'iptu',costTypeId:'iptu',description:'IPTU',period:'2026',
  year:2026,amount:600,useCalculationDate:false,calculationMode:'annual_proportional' as const}],
 additionalRevenues:[]
}} as ProcessTask;
const withFeeComment=generateOfficialAdministrativeComment(withAdministrativeFee);
assert.match(withFeeComment,/CUSTAS: R\$\s*501,70/,'Taxa administrativa pertence à 1ª parcela de IPTU, não à 2ª de custas');
assert.equal(buildFinancialSummary(withAdministrativeFee).allocationRows[0].amount,660,'Primeira parcela integra IPTU e taxa administrativa');
assert.match(withFeeComment,/IPTU EM ABERTO: R\$\s*660,00/,'IPTU do comentário coincide com a 1ª parcela, incluindo a taxa');

const onlyRegistered={...expenseSample,adminCancellationData:{
 ...expenseSample.adminCancellationData!,
 additionalRevenues:[{id:'other',description:'Valor informativo',amount:682.82,period:'',discountFromRefund:false}]
}} as ProcessTask;
const registeredComment=generateOfficialAdministrativeComment(onlyRegistered);
assert.match(registeredComment,/CUSTAS: R\$\s*501,70/);
assert.match(registeredComment,/OUTRAS RECEITAS: R\$\s*682,82/,'Receita meramente registrada não é renomeada como custa');
assert.match(registeredComment,/IPTU EM ABERTO: R\$\s*602,11/);

// Caso real: comentário precisa refletir o demonstrativo de distrato, sem
// deduzir novamente receitas que já compõem as custas da tela.
const screenSource={...expenseSample,
 distratoData:{
  paidPrincipalAmount:16970.97,retentionPercentage:50,
  outstandingIptuAmount:602.10,outstandingSaleCostsAmount:1184.54,
  totalToReceive:6698.84
 },
 adminCancellationData:{
  ...expenseSample.adminCancellationData!,
  iptuPendingAmount:547.37,cartorioCostsAmount:1239.26,
  refundBaseAmount:6698.84
 }
} as ProcessTask;
const screenComment=generateOfficialAdministrativeComment(screenSource);
assert.match(screenComment,/CUSTAS: R\$\s*1\.239,26/,'Custas idênticas à 2ª parcela vigente, mesmo com valor anterior diferente na Tela de Distrato');
assert.equal(buildFinancialSummary(screenSource).allocationRows[0].amount,547.37,'Primeira parcela do demonstrativo representa a fonte vigente');
assert.match(screenComment,/IPTU EM ABERTO: R\$\s*547,37/,'Priorizar a 1ª parcela financeira mesmo quando a Tela de Distrato tem valor antigo diferente');
assert.match(screenComment,/PROVISIONADO: R\$\s*5\.961,30/,'Comentário deve refletir o saldo final do demonstrativo depois dos abatimentos registrados, sem usar base antiga do distrato');
assert.doesNotMatch(screenComment,/CUSTAS: R\$\s*1\.184,54/,'A Tela de Distrato antiga não prevalece sobre a alocação financeira atual');
const staleScreen={...screenSource,distratoData:{...screenSource.distratoData!,totalToReceive:6698.90}} as ProcessTask;
assert.doesNotMatch(generateOfficialAdministrativeComment(staleScreen),/PROVISIONADO: R\$\s*6\.698,90/,'Saldo incoerente da tela não pode ser afirmado como confirmado');

console.log('Comentários oficiais administrativo, judicial e bilateral: conteúdo, valores, centavos, distinção da tesouraria e omissões OK.');

const noRetentionJudicial=generateOfficialJudicialComment({...agreement,agreementData:{...agreement.agreementData,iptuWithheldAmount:0,lawyerFeesAmount:0}});
assert.ok(noRetentionJudicial.includes('NÃO HOUVE RETENÇÃO DE IPTU'));
assert.ok(noRetentionJudicial.includes('NÃO HAVERÁ PAGAMENTO DE HONORÁRIOS ADVOCATÍCIOS'));
assert.ok(noRetentionJudicial.includes('03 PARCELAS DE R$ 1.924,79'));
