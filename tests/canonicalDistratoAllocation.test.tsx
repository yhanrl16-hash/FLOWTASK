import assert from 'node:assert/strict';
import React from 'react';
import {renderToStaticMarkup} from 'react-dom/server';
import type {ProcessTask} from '../src/types';
import {importedFinancialBasis} from '../src/utils/importedFinancials';
import {canonicalDistratoAllocation,alignPaymentsWithDistrato,synchronizeDistratoToAdministrative}
 from '../src/utils/canonicalDistratoAllocation';
import {getAdministrativeRefund} from '../src/utils/refundDeductions';
import {simulateInstallmentMaintenance} from '../src/utils/installmentMaintenance';
import {synchronizeMaintenanceToAdmin} from '../src/utils/maintenanceAdminSynchronization';
import {buildFinancialSummary} from '../src/utils/financialSummary';
import {generateOfficialAdministrativeComment} from '../src/utils/officialProcessComment';
import {FinancialSummary} from '../src/components/FinancialSummary';
import {RefundAllocation} from '../src/components/RefundAllocation';

const d={
 paidPrincipalAmount:2050,contractInterestAmount:360,monetaryCorrectionAmount:0,
 additionAmount:0,discountAmount:10,assignmentOfRightsAmount:0,
 retentionPercentage:25,totalPaidAmount:2400,calculatedRetentionAmount:600,
 outstandingIptuAmount:260.45,outstandingSaleCostsAmount:179.55,
 totalToReceive:1360,
};
const adminBase={
 refundBaseAmount:1800,iptuPendingAmount:321.54,legacyIptuConfirmed:false,
 iptuBaseValue:0,iptuAdminRate:0,inspectionCost:179.57,
};
const task={
 id:'test-unique-distrato-split',processNumber:'TEST-SPLIT',
 taskName:'EXEMPLO',clientName:'CLIENTE FICTÍCIO',clientId:'TEST',
 quadra:'01',lote:'03',loteamento:'LOTE TESTE',
 category:'Distrato Unilateral',
 distratoData:d,
 adminCancellationData:{...adminBase,importedFinancials:{
  basis:importedFinancialBasis(adminBase),distrato:1800,costs:179.57,provisioned:1620.43,
 }},
 paymentAllocations:{
  iptu:{paymentDate:'2026-12-11',paymentProcessNumber:'IP-01',amount:0,scheduleConfirmed:true},
  costs:{paymentDate:'2026-12-12',paymentProcessNumber:'CU-01',amount:179.57,scheduleConfirmed:true},
  provisioned:{paymentDate:'2026-12-13',paymentProcessNumber:'PR-01',amount:1620.43,scheduleConfirmed:true},
 },
} as unknown as ProcessTask;

const before=JSON.stringify(task);
assert.deepEqual(canonicalDistratoAllocation(task),{base:1800,iptu:260.45,costs:179.55,provisioned:1360});
const current=getAdministrativeRefund(task);
assert.deepEqual(current.allocationRows.map(x=>[x.number,x.amount]),[[1,260.45],[2,179.55],[3,1360]]);
assert.equal(current.finalAmount,1360);
assert.equal(current.base,1800);
assert.equal(current.deductionsTotal,440);
assert.equal(buildFinancialSummary(task).provisioned,1360);
assert.equal(buildFinancialSummary(task).recordedTotal,179.57,'Custas originais não são reescritas');
assert.equal(current.importedFinancials?.provisioned,1620.43,'CSV original permanece no snapshot');
assert.equal(task.adminCancellationData?.iptuPendingAmount,321.54,'IPTU antigo não confirmado preservado');
assert.equal(Math.round(current.allocationRows.reduce((n,p)=>n+p.amount,0)*100),180000);
const official=generateOfficialAdministrativeComment(task);
assert.match(official,/^CUSTAS: R\$ 179,55$/m);
assert.match(official,/^IPTU EM ABERTO: R\$ 260,45$/m);
assert.match(official,/^PROVISIONADO: R\$ 1\.360,00$/m);
assert.doesNotMatch(official,/^PROVISIONADO: R\$ 1\.620,43$/m);

const allocationHtml=renderToStaticMarkup(<RefundAllocation source={task}/>);
assert.ok(allocationHtml.indexOf('IPTU em aberto — Tela de Distrato')<
 allocationHtml.indexOf('Soma das custas — Tela de Distrato'),'A ordem de parcelas é IPTU antes de custas');
assert.match(allocationHtml,/1ª/);
assert.match(allocationHtml,/2ª/);
assert.match(allocationHtml,/R\$\s*260,45/);
assert.match(allocationHtml,/R\$\s*179,55/);
assert.match(allocationHtml,/R\$\s*1\.360,00/);
assert.match(allocationHtml,/R\$\s*179,57/,'Divergência de dois centavos fica visível');
const summaryHtml=renderToStaticMarkup(<FinancialSummary source={task}
 paymentAllocations={task.paymentAllocations} onPaymentAllocationsChange={()=>{}}/>);
assert.match(summaryHtml,/Parcelas sincronizadas com a Tela de Distrato/);
assert.match(summaryHtml,/Valores históricos do CSV preservados/);
assert.match(summaryHtml,/1ª parcela — IPTU/);
assert.match(summaryHtml,/2ª parcela — Custas/);
const inputStart=summaryHtml.indexOf('data-collab-field="paymentAllocations.iptu.amount"');
assert.ok(inputStart>0,'Campo do IPTU deve existir no ADM');
const iptuInput=summaryHtml.slice(inputStart,summaryHtml.indexOf('/>',inputStart));
assert.match(iptuInput,/value="260.45"/,
 'O valor corrente da primeira parcela prevalece mesmo com rascunho 0');
assert.match(iptuInput,/readOnly/,'Valor financeiro calculado não pode ser alterado em duplicidade no ADM');
assert.match(summaryHtml,/value="179.55"/);
assert.match(summaryHtml,/value="1360"/);

const aligned=alignPaymentsWithDistrato(task.paymentAllocations,canonicalDistratoAllocation(task)!);
assert.deepEqual([aligned.iptu?.amount,aligned.costs?.amount,aligned.provisioned?.amount],
 [260.45,179.55,1360]);
assert.equal(aligned.iptu?.paymentDate,'2026-12-11');
assert.equal(aligned.costs?.paymentProcessNumber,'CU-01');
assert.equal(aligned.provisioned?.paymentDate,'2026-12-13');
assert.equal(aligned.costs?.scheduleConfirmed,true,'Alterar valor não exige confirmação manual quando os dados de pagamento permanecem válidos');
assert.equal(aligned.provisioned?.scheduleConfirmed,true);
assert.equal(JSON.stringify(task),before,'Não mutar processo ou CSV durante cálculos');

const saved=synchronizeDistratoToAdministrative(task,d);
assert.equal(saved.adminCancellationData?.refundBaseAmount,1800);
assert.equal(saved.adminCancellationData?.provisionedRefundAmount,1360);
assert.equal(saved.adminCancellationData?.importedFinancials?.provisioned,1620.43);
assert.equal(saved.adminCancellationData?.inspectionCost,179.57);
assert.equal(saved.paymentAllocations?.iptu?.amount,260.45);
assert.equal(saved.paymentAllocations?.provisioned?.amount,1360);

const createPlan=(iptuCents:number,costsCents:number)=>{
 const simulated=simulateInstallmentMaintenance(1800,3,{1:iptuCents,2:costsCents});
 return {totalAmount:1800,count:3,fixedCents:{1:iptuCents,2:costsCents},
  rows:simulated.rows,updatedAt:'2026-11-23T16:00:00.000Z'};
};
assert.equal(synchronizeMaintenanceToAdmin(task,createPlan(26045,17955))
 .adminCancellationData?.provisionedRefundAmount,1360,
 'Manutenção com mesmos valores da origem pode ser salva normalmente');
assert.throws(()=>synchronizeMaintenanceToAdmin(task,createPlan(26044,17955)),
 /divergem da Tela de Distrato/,
 'Uma mudança conflitante na Manutenção não pode desfazer o fechamento do Distrato');
const bilateral={...task,category:'Distrato Bilateral'} as ProcessTask;
assert.equal(canonicalDistratoAllocation(bilateral)?.provisioned,1360,'Mesma lógica de parcelas no distrato bilateral');
const impossible={...task,distratoData:{...d,totalToReceive:1360.01}} as ProcessTask;
assert.equal(canonicalDistratoAllocation(impossible),undefined,
 'Não sincronizar saldo não conciliado ou alterar valor para forçar fechamento');
const missing={...task,distratoData:{...d,outstandingIptuAmount:undefined}} as ProcessTask;
assert.equal(canonicalDistratoAllocation(missing),undefined,'Não inventar IPTU ausente');
const noCategory={...task,category:'Acordo Jurídico'} as ProcessTask;
assert.equal(canonicalDistratoAllocation(noCategory),undefined);
const noItemizedCharges={...task,
 adminCancellationData:{...adminBase},
 distratoData:{...d,outstandingIptuAmount:0,outstandingSaleCostsAmount:0,totalToReceive:1800},
} as ProcessTask;
assert.equal(canonicalDistratoAllocation(noItemizedCharges),undefined,
 'Sem rubricas discriminadas no Distrato, o ADM pode conter custas próprias');
assert.equal(buildFinancialSummary(noItemizedCharges).provisioned,1620.43,
 'Não apagar as custas válidas do ADM quando o Distrato está sem encargos');
const zero={...task,distratoData:{
 ...d,outstandingIptuAmount:0,totalToReceive:1620.45,
}} as ProcessTask;
assert.equal(canonicalDistratoAllocation(zero)?.iptu,0,'IPTU zero explicitamente informado é válido');
console.log('Distrato único: parcelas 1/2/3, cálculos, CSV, agendamentos e ambos os tipos de distrato conferidos.');

 // Regressão anonimizada do PROC-2026-0125: saldo bruto gravado no campo líquido.
 const legacyDistrato={...d,paidPrincipalAmount:8110.08,contractInterestAmount:2644.92,
 monetaryCorrectionAmount:611.89,additionAmount:1.31,discountAmount:18.58,assignmentOfRightsAmount:0,
 totalPaidAmount:11349.62,calculatedRetentionAmount:5674.81,retentionPercentage:50,
 outstandingIptuAmount:1563.74,outstandingSaleCostsAmount:534,outstandingDebtAmount:2097.74,totalToReceive:5674.81};
 const legacyTask={...task,distratoData:legacyDistrato,adminCancellationData:{...task.adminCancellationData!,
 refundBaseAmount:5674.81,provisionedRefundAmount:5674.81},paymentAllocations:{
 provisioned:{paymentDate:'',paymentProcessNumber:'',amount:3577.07,scheduleConfirmed:false}}};
 const legacyBefore=JSON.stringify(legacyTask);
 assert.deepEqual(canonicalDistratoAllocation(legacyTask),{base:5674.81,iptu:1563.74,costs:534,provisioned:3577.07});
 assert.equal(getAdministrativeRefund(legacyTask).finalAmount,3577.07);
 assert.equal(buildFinancialSummary(legacyTask).provisioned,3577.07);
 assert.match(generateOfficialAdministrativeComment(legacyTask),/^PROVISIONADO: R\$ 3\.577,07$/m);
 const repaired=synchronizeDistratoToAdministrative(legacyTask,legacyDistrato);
 assert.equal(repaired.distratoData?.totalToReceive,3577.07);
 assert.equal(repaired.adminCancellationData?.refundBaseAmount,5674.81);
 assert.equal(repaired.adminCancellationData?.provisionedRefundAmount,3577.07);
 assert.equal(repaired.paymentAllocations?.provisioned?.amount,3577.07);
 assert.deepEqual(repaired.adminCancellationData?.importedFinancials,legacyTask.adminCancellationData?.importedFinancials);
 assert.equal(JSON.stringify(legacyTask),legacyBefore);
 assert.equal(canonicalDistratoAllocation({...legacyTask,distratoData:{...legacyDistrato,totalToReceive:5000}}),undefined);
 assert.equal(canonicalDistratoAllocation({...legacyTask,distratoData:{...legacyDistrato,outstandingIptuAmount:undefined}}),undefined);

import {unilateralFinancialRequirements,synchronizeUnilateralFinancialPendings,FINANCIAL_PENDING_PREFIX} from '../src/utils/unilateralFinancialFinalization';
import {paymentSchedulingRequirements} from '../src/utils/postApprovalRequirements';
const validSchedule={...task,pendings:[],adminCancellationData:{...task.adminCancellationData!,provisionedRefundAmount:1620.43},paymentAllocations:{
 iptu:{paymentDate:'2026-12-11',paymentProcessNumber:'3647 e 3648',amount:260.45},
 costs:{paymentDate:'2026-12-12',paymentProcessNumber:'3647',amount:179.55},
 provisioned:{paymentDate:'2026-12-13',paymentProcessNumber:'3647',amount:1360},
}};
const financialRows=unilateralFinancialRequirements(validSchedule);
assert.deepEqual(financialRows.map(r=>r.required),[26045,17955,136000]);
assert.ok(financialRows.every(r=>r.done),'Valores antigos do CSV e IPTU legado não bloqueiam a distribuição vigente');
assert.ok(paymentSchedulingRequirements(validSchedule).every(r=>r.done));
assert.equal(synchronizeUnilateralFinancialPendings(validSchedule,'2026-12-02T12:00:00Z').pendings.filter(p=>p.status==='pendente').length,0);
const missingCosts={...validSchedule,paymentAllocations:{...validSchedule.paymentAllocations,costs:{...validSchedule.paymentAllocations.costs,paymentProcessNumber:''}}};
assert.equal(unilateralFinancialRequirements(missingCosts).find(r=>r.id===FINANCIAL_PENDING_PREFIX+'costs')?.done,false);
assert.ok(paymentSchedulingRequirements(missingCosts).some(r=>!r.done));
const staleAmounts={...validSchedule,paymentAllocations:task.paymentAllocations};
assert.ok(unilateralFinancialRequirements(staleAmounts).every(r=>r.done),'Referências válidas sem vínculos detalhados usam valores oficiais, não alocações legadas');

import {processPaymentSources} from '../src/utils/processPaymentSources';
const insufficient=(iptu:number,costs:number)=>({...task,distratoData:{...d,outstandingIptuAmount:iptu,outstandingSaleCostsAmount:costs,totalToReceive:0,outstandingDebtAmount:iptu+costs,balanceDueAmount:Math.max(0,iptu+costs-1800)}});
const partialCosts=insufficient(1200,900);
assert.deepEqual(canonicalDistratoAllocation(partialCosts),{base:1800,iptu:1200,costs:600,provisioned:0});
assert.deepEqual(getAdministrativeRefund(partialCosts).uncoveredCharges,{iptu:0,costs:300,total:300});
assert.equal(getAdministrativeRefund(partialCosts).accountingBalance,-300);
assert.equal(getAdministrativeRefund(partialCosts).deductionsTotal,1800);
assert.deepEqual(processPaymentSources(partialCosts).map(r=>[r.id,r.amountCents]),[['iptu',120000],['costs',60000]]);
const partialTax=insufficient(2000,300);
assert.deepEqual(canonicalDistratoAllocation(partialTax),{base:1800,iptu:1800,costs:0,provisioned:0});
assert.deepEqual(buildFinancialSummary(partialTax).uncoveredCharges,{iptu:200,costs:300,total:500});
assert.deepEqual(processPaymentSources(partialTax).map(r=>[r.id,r.amountCents]),[['iptu',180000]]);
const exact=insufficient(1000,800);
assert.deepEqual(canonicalDistratoAllocation(exact),{base:1800,iptu:1000,costs:800,provisioned:0});
assert.equal(getAdministrativeRefund(exact).uncoveredCharges?.total,0);
const beforeShort=JSON.stringify(partialCosts);
const savedShort=synchronizeDistratoToAdministrative(partialCosts,partialCosts.distratoData!);
assert.equal(savedShort.distratoData?.outstandingIptuAmount,1200);
assert.equal(savedShort.distratoData?.outstandingSaleCostsAmount,900);
assert.equal(savedShort.distratoData?.outstandingDebtAmount,2100);
assert.equal(savedShort.distratoData?.balanceDueAmount,300);
assert.equal(savedShort.paymentAllocations?.costs?.amount,600);
assert.equal(savedShort.adminCancellationData?.provisionedRefundAmount,0);
assert.equal(JSON.stringify(partialCosts),beforeShort);
assert.equal(canonicalDistratoAllocation({...partialTax,category:'Distrato Bilateral'})?.iptu,1800);
assert.match(generateOfficialAdministrativeComment(partialTax),/^IPTU EM ABERTO: R\$ 2\.000,00$/m);
assert.match(generateOfficialAdministrativeComment(partialTax),/^CUSTAS: R\$ 300,00$/m);
assert.match(generateOfficialAdministrativeComment(partialTax),/^PROVISIONADO: R\$ 0,00$/m);
assert.match(generateOfficialAdministrativeComment(partialTax),/ABATIMENTOS LIMITADOS AO SALDO:/);
assert.match(renderToStaticMarkup(<FinancialSummary source={partialTax}/>),/Não coberto/);
console.log('Saldo insuficiente: IPTU prioritário, custas parciais, restituição zero e dívida original preservada.');

import {calculateDistratoTotals} from '../src/utils/processCalculations';
const autoRetentionInputs={paidPrincipalAmount:15910.78,contractInterestAmount:9275.71,monetaryCorrectionAmount:177.48,additionAmount:38.17,discountAmount:102.5,assignmentOfRightsAmount:0,retentionPercentage:50,retentionEntries:[{id:'fixed-first',label:'Desconto fixo',mode:'fixed' as const,percentage:0,fixedAmount:151.78}],outstandingIptuAmount:343.09,outstandingIptuSource:'manual' as const,outstandingSaleCostsAmount:840.77,outstandingSaleCostsSource:'manual' as const};
const autoRetentionData={...autoRetentionInputs,...calculateDistratoTotals(autoRetentionInputs)};
const savedAutoRetention=synchronizeDistratoToAdministrative(task,autoRetentionData);
assert.equal(savedAutoRetention.distratoData?.calculatedRetentionAmount,12725.71);
assert.equal(savedAutoRetention.adminCancellationData?.refundBaseAmount,12573.93);
assert.equal(savedAutoRetention.adminCancellationData?.provisionedRefundAmount,11390.07);
assert.equal(buildFinancialSummary(savedAutoRetention).provisioned,11390.07);
assert.equal(savedAutoRetention.adminCancellationData?.importedFinancials?.provisioned,1620.43);
assert.equal(savedAutoRetention.paymentAllocations?.provisioned?.paymentProcessNumber,task.paymentAllocations?.provisioned?.paymentProcessNumber);

// Snapshot completo do erro: cálculo correto na ficha, cópia manual e retenção antigas.
// Deve reconciliar na leitura e no salvamento, sem modificar o histórico financeiro.
const staleUau={...task,distratoData:{...autoRetentionInputs,retentionCalculationMode:'original' as const,outstandingIptuAmount:1098.60,outstandingSaleCostsSource:'calculated' as const,totalPaidAmount:25299.64,calculatedRetentionAmount:12801.60,totalToReceive:10558.67,outstandingDebtAmount:1939.37,balanceDueAmount:0},adminCancellationData:{...task.adminCancellationData!,saleDate:'2023-01-11',calculationDate:'2025-08-05',iptuYearDivisor:360,iptuAdminRate:10,iptuRevenueItems:[{id:'fiscal',costTypeId:'iptu',year:2025,period:'2025',description:'IPTU',amount:517.44,calculationMode:'integral' as const,useCalculationDate:false}],iptuCostsAmount:518.44,inspectionCost:153.35,cartorioCostsAmount:168.98,refundBaseAmount:12498.04,provisionedRefundAmount:10558.67},paymentEntries:[{id:'old',sourceId:'refund:1',amountCents:1165727,status:'programado'}]} as unknown as ProcessTask;
const staleUauBefore=JSON.stringify(staleUau);
assert.deepEqual(canonicalDistratoAllocation(staleUau),{base:12573.93,iptu:343.09,costs:840.77,provisioned:11390.07});
assert.equal(buildFinancialSummary(staleUau).retained,12725.71);
assert.equal(buildFinancialSummary(staleUau).provisioned,11390.07);
assert.equal(getAdministrativeRefund(staleUau).accountingBalance,11390.07);
assert.equal(getAdministrativeRefund(staleUau).uncoveredCharges?.total,0);
assert.deepEqual(processPaymentSources(staleUau).map(row=>row.amountCents),[34309,84077,1139007]);
const savedUau=synchronizeDistratoToAdministrative(staleUau,staleUau.distratoData!);
assert.equal(savedUau.distratoData?.calculatedRetentionAmount,12725.71);
assert.equal(savedUau.distratoData?.outstandingIptuAmount,343.09);
assert.equal(savedUau.adminCancellationData?.provisionedRefundAmount,11390.07);
assert.equal(savedUau.adminCancellationData?.iptuPendingAmount,343.09);
assert.deepEqual(savedUau.paymentEntries,staleUau.paymentEntries);
assert.equal(JSON.stringify(staleUau),staleUauBefore);

// Retenção explicitamente zero: preservar o valor a restituir, sem alocar IPTU/custas.
for(const category of ['Distrato Unilateral','Distrato Bilateral'] as const){
 const zeroData={...d,retentionPercentage:0,calculatedRetentionAmount:0,totalToReceive:1960};
 const zeroTask={...task,category,distratoData:zeroData};
 assert.equal(calculateDistratoTotals(zeroData).totalToReceive,2400);
 assert.deepEqual(canonicalDistratoAllocation(zeroTask),{base:2400,iptu:0,costs:0,provisioned:2400});
 const result=getAdministrativeRefund(zeroTask);
 assert.equal(result.deductionsTotal,0);assert.equal(result.automaticCharges,0);assert.equal(result.finalAmount,2400);
 assert.equal(result.accountingBalance,2400);
 assert.equal(buildFinancialSummary(zeroTask).provisioned,2400);
 assert.ok(buildFinancialSummary(zeroTask).revenueGroups.every(g=>g.deducted===0));
 const saved=synchronizeDistratoToAdministrative(zeroTask,zeroData as NonNullable<ProcessTask['distratoData']>);
 assert.equal(saved.distratoData?.totalToReceive,2400);
 assert.equal(saved.distratoData?.outstandingIptuAmount,260.45,'Preserva o débito de origem');
 assert.equal(saved.paymentAllocations?.iptu?.amount,0);
}
assert.notEqual(calculateDistratoTotals({...d,retentionPercentage:0,retentionEntries:[{id:'fixed',label:'ATO',mode:'fixed',fixedAmount:10,percentage:0}]}).calculatedRetentionAmount,0);
