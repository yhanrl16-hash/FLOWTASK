import assert from 'node:assert/strict';
import React from 'react';
import {renderToStaticMarkup} from 'react-dom/server';
import {buildFinancialSummary,FINANCIAL_SUMMARY_RULES,FinancialSummarySource} from '../src/utils/financialSummary';
import {FinancialSummary} from '../src/components/FinancialSummary';
import {resolvePaymentAllocations,updatePaymentAllocation,legacyProvisionedPayment} from '../src/utils/paymentAllocations';
import {calculateDistratoTotals} from '../src/utils/processCalculations';
import {importedFinancialBasis} from '../src/utils/importedFinancials';
import {jsPDF} from 'jspdf';
import {appendFinancialSummary} from '../src/utils/appendFinancialSummary';
import {mkdirSync,writeFileSync} from 'node:fs';
const d={paidPrincipalAmount:17751.40,contractInterestAmount:4251.78,monetaryCorrectionAmount:2504.72,additionAmount:1.13,discountAmount:717.04,assignmentOfRightsAmount:0,retentionPercentage:50};
const totals=calculateDistratoTotals(d);
assert.equal(totals.totalPaidAmount,23791.99);assert.equal(totals.calculatedRetentionAmount,11896);
const source:FinancialSummarySource={category:'Distrato Bilateral',distratoData:{...d,...totals},adminCancellationData:{refundBaseAmount:11895.99,refundDeductions:[{id:'1',installment:'1',dueDate:'2026-11-25',amount:2287.74},{id:'2',installment:'2',dueDate:'2026-12-25',amount:154.29}],refundFinalDueDate:'2028-12-29'}};
const s=buildFinancialSummary(source);assert.equal(s.provisioned,9453.96);assert.equal(s.deductionsTotal,2442.03);
const additional=[{id:'a',description:'Carta',period:'2026',amount:0.1,discountFromRefund:true},{id:'b',description:'Carta',period:'2026',amount:0.2,discountFromRefund:true},{id:'c',description:'Registro',period:'2026',amount:500,discountFromRefund:false}];
const grouped=buildFinancialSummary({...source,adminCancellationData:{refundBaseAmount:100,additionalRevenues:additional}});
assert.equal(grouped.recordedTotal,500.3);assert.equal(grouped.discountedRevenueTotal,0.3);assert.equal(grouped.provisioned,99.7);assert.equal(grouped.revenueGroups[0].amount,0.3);
assert.equal(buildFinancialSummary({...source,adminCancellationData:{refundBaseAmount:0}}).provisioned,0);
assert.equal(buildFinancialSummary({category:'Acordo Jurídico',agreementData:{netAmountToReceive:123}}).provisioned,123);
assert.equal(buildFinancialSummary({category:'Distrato Bilateral',adminCancellationData:{provisionedAmount:100,retainedAmount:50}}).provisioned,50);
const fiscal=buildFinancialSummary({...source,adminCancellationData:{refundBaseAmount:1000,calculationDate:'2026-01-01',iptuAdminRate:10,iptuRevenueItems:[{id:'y1',description:'IPTU',period:'2025',year:2025,amount:100},{useCalculationDate:true,id:'y2',description:'IPTU',period:'2026',year:2026,amount:360}]}});
assert.equal(fiscal.recordedTotal,111.1);assert.equal(fiscal.provisioned,888.9);
const negative=buildFinancialSummary({...source,adminCancellationData:{refundBaseAmount:0,additionalRevenues:additional}});assert.equal(negative.provisioned,0);assert.equal(negative.accountingBalance,-0.3,'Diferença contábil preservada fora do valor a devolver');
const zero=buildFinancialSummary({...source,adminCancellationData:{refundBaseAmount:0}});
assert.equal(zero.provisioned,0);
assert.equal(zero.accountingBalance,0);
const importedData={refundBaseAmount:0};
const negativeImported=buildFinancialSummary({...source,adminCancellationData:{
 ...importedData,importedFinancials:{basis:importedFinancialBasis(importedData),provisioned:-29.7},
}});
assert.equal(negativeImported.provisioned,0,'Importação não pode produzir pagamento negativo');
assert.equal(negativeImported.accountingBalance,-29.7,'Valor original importado permanece rastreável');
assert.equal(negativeImported.importedFinancials?.provisioned,-29.7);

const html=renderToStaticMarkup(<FinancialSummary source={source}/>);assert.match(html,/9\.453,96/);assert.match(html,/PROVISIONADO/);assert.equal(FINANCIAL_SUMMARY_RULES.length,13);assert.ok(FINANCIAL_SUMMARY_RULES.some(rule=>rule.id==='sale-year'));
const legacySource={...source,paymentDate:'2026-11-23',paymentProcessNumber:'PGTO-2026-0042'};
const legacy=resolvePaymentAllocations(legacySource);
assert.equal(legacy.provisioned?.paymentDate,'2026-11-23');
assert.equal(legacy.provisioned?.paymentProcessNumber,'PGTO-2026-0042');
assert.equal(legacy.iptu,undefined,'registro antigo não deve herdar a data da última parcela');
assert.equal(legacy.costs,undefined);
const first=updatePaymentAllocation(legacy,'iptu',{paymentDate:'2026-11-20',paymentProcessNumber:'PAG-IPTU-001'});
const second=updatePaymentAllocation(first,'costs',{paymentDate:'2026-11-21',paymentProcessNumber:'PAG-CUSTAS-002'});
const third=updatePaymentAllocation(second,'provisioned',{paymentDate:'2026-11-30',paymentProcessNumber:'PAG-CLIENTE-003'});
assert.equal(first.costs,undefined);
assert.equal(second.iptu?.paymentDate,'2026-11-20');
assert.equal(third.costs?.paymentDate,'2026-11-21');
assert.equal(third.provisioned?.paymentDate,'2026-11-30');
assert.equal(third.iptu?.paymentProcessNumber,'PAG-IPTU-001');
assert.deepEqual(legacyProvisionedPayment(third),{paymentDate:'2026-11-30',paymentProcessNumber:'PAG-CLIENTE-003'});
assert.equal(resolvePaymentAllocations({...legacySource,paymentAllocations:third}).provisioned?.paymentDate,'2026-11-30','novo cadastro prevalece sobre legado');
const paymentSummary={...legacySource,paymentAllocations:third};
const paymentHtml=renderToStaticMarkup(<FinancialSummary source={paymentSummary}/>);
for(const day of ['20/11/2026','21/11/2026','30/11/2026'])assert.match(paymentHtml,new RegExp(day));
for(const process of ['PAG-IPTU-001','PAG-CUSTAS-002','PAG-CLIENTE-003'])assert.match(paymentHtml,new RegExp(process));
assert.match(paymentHtml,/Data de pagamento da 1ª parcela/);
assert.match(paymentHtml,/Data de pagamento da 2ª parcela/);
assert.match(paymentHtml,/Data de pagamento da última parcela/);
const formHtml=renderToStaticMarkup(<FinancialSummary source={paymentSummary} paymentAllocations={third} onPaymentAllocationsChange={()=>{}}/>);
assert.equal((formHtml.match(/type="date"/g)||[]).length,3,'três entradas independentes de data');
assert.equal((formHtml.match(/Nº do processo/g)||[]).length,3,'três entradas de processo de pagamento');
assert.equal(buildFinancialSummary(paymentSummary).provisioned,s.provisioned,'metadados de pagamento não alteram valores');
assert.equal(buildFinancialSummary(paymentSummary).deductionsTotal,s.deductionsTotal);
const pdfWithPayments=new jsPDF();appendFinancialSummary(pdfWithPayments,paymentSummary,20);
const negativeHtml=renderToStaticMarkup(<FinancialSummary source={{...source,adminCancellationData:{refundBaseAmount:0,additionalRevenues:additional}}}/>);assert.match(negativeHtml,/role="status"/);
assert.match(negativeHtml,/Provisionado limitado a R\$ 0,00/,'Explicar regra do mínimo zero sem criar pagamento negativo');
assert.doesNotMatch(negativeHtml,/Esse valor não pode ser salvo/,'saldo negativo não deve impedir o salvamento');
const pdf=new jsPDF();appendFinancialSummary(pdf,source,20);mkdirSync('/tmp/flowtask-summary-tests',{recursive:true});writeFileSync('/tmp/flowtask-summary-tests/provisionado-summary.pdf',Buffer.from(pdf.output('arraybuffer')));
console.log('Resumo validado: composição, retenção, parcelas, centavos, subtotais, registro sem desconto, base zero, legado, acordo, IPTU inclusivo, alerta negativo, renderização e PDF.');

const reconciledSource:FinancialSummarySource={
 category:'Distrato Unilateral',
 distratoData:{totalToReceive:6698.84,outstandingIptuAmount:602.10,outstandingSaleCostsAmount:1184.54},
 adminCancellationData:{
  refundBaseAmount:6698.84,calculationDate:'2026-11-11',saleDate:'2024-10-08',
  iptuBaseValue:625.56,iptuYearDivisor:360,iptuAdminRate:10,cartorioCostsAmount:501.70,
  additionalRevenues:[{id:'legacy-iptu-cost',description:'CUSTA DE IPTU',period:'',amount:682.82,discountFromRefund:true}],
 },
};
const reconciled=buildFinancialSummary(reconciledSource);
assert.equal(reconciled.provisioned,6698.83);
assert.equal(reconciled.deductionsTotal,0.01);
assert.equal(reconciled.chargesAlreadyIncluded,1786.62);
assert.equal(reconciled.recordedTotal,1786.63);
assert.equal(reconciled.allocationRows[1].amount,1184.52);
assert.equal(reconciled.discountedRevenueTotal,0);
assert.equal(reconciled.unreconciledCostDifference,0.02);
assert.equal(buildFinancialSummary({...reconciledSource,distratoData:{...reconciledSource.distratoData,outstandingSaleCostsAmount:1184.51}}).provisioned,6016.01);
assert.equal(buildFinancialSummary({...reconciledSource,adminCancellationData:{...reconciledSource.adminCancellationData,refundBaseAmount:8000}}).provisioned,6213.37);
assert.equal(buildFinancialSummary({...reconciledSource,distratoData:{...reconciledSource.distratoData,outstandingSaleCostsAmount:1184.55}}).provisioned,6016.01);

const onlyDate=updatePaymentAllocation({},'iptu',{paymentDate:'2026-12-15',paymentProcessNumber:''});
assert.equal(onlyDate.iptu?.scheduleConfirmed,false);
const auto=updatePaymentAllocation(onlyDate,'iptu',{paymentDate:'2026-12-15',paymentProcessNumber:'3647 e 3648'});
assert.equal(auto.iptu?.scheduleConfirmed,true);
for(const patch of [{paymentDate:''},{paymentDate:'2026-02-30'},{paymentProcessNumber:''},{paymentProcessNumber:'pendente'}]){
 assert.equal(updatePaymentAllocation(auto,'iptu',{...auto.iptu!,...patch}).iptu?.scheduleConfirmed,false);
}
assert.equal(resolvePaymentAllocations({paymentDate:'2026-12-15',paymentProcessNumber:'3647'}).provisioned?.scheduleConfirmed,true);
assert.equal(resolvePaymentAllocations({paymentAllocations:{iptu:{paymentDate:'2026-12-15',paymentProcessNumber:'',scheduleConfirmed:true}}}).iptu?.scheduleConfirmed,false);
assert.match(formHtml,/Agendamento confirmado de/);
assert.doesNotMatch(formHtml,/aria-label="Confirmar agendamento/);
