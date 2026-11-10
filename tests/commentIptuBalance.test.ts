import assert from 'node:assert/strict';
import type {ProcessTask} from '../src/types';
import {buildFinancialSummary} from '../src/utils/financialSummary';
import {deriveProcessCommentSchedule,commentScheduledTotal,canonicalCommentRefund} from '../src/utils/commentProcessBindings';
import {financialCommentValues,renderProcessFinancialComment,FINANCIAL_COMMENT_TEMPLATES} from '../src/utils/financialCommentTemplates';

const task={
 id:'sample-refund',taskName:'Distrato',processNumber:'TEST-2026-1',
 category:'Distrato Unilateral',clientName:'CLIENTE TESTE',quadra:'17A',lote:'01',loteamento:'CAMPO BELLO',
 adminCancellationData:{
  refundBaseAmount:3888.30,iptuAdminRate:0,
  iptuYearsDescription:'2023 A 2026',
  iptuRevenueItems:[{id:'iptu-2026',year:2026,description:'IPTU',period:'2026',amount:1867.15,useCalculationDate:false}],
  cartorioCostsAmount:479.37,
 },
 installmentMaintenance:{
  totalAmount:3888.30,count:3,fixedCents:{},
  rows:[{number:1,amountCents:186715,isFixed:true},{number:2,amountCents:47937,isFixed:true},{number:3,amountCents:154178,isFixed:true}],updatedAt:'2026-11-10'
 },
 comments:[],auditLogs:[],
} as unknown as ProcessTask;
const summary=buildFinancialSummary(task);
assert.equal(summary.allocationRows[0].amount,1867.15);
assert.equal(summary.allocationRows[1].amount,479.37);
assert.equal(summary.provisioned,1541.78);
assert.equal(canonicalCommentRefund(task),1541.78);
assert.equal(commentScheduledTotal(task),3888.30,'Gross amount only from a valid allocation breakdown');
const schedule=deriveProcessCommentSchedule(task);
assert.equal(schedule.warning,undefined);
assert.equal(schedule.allocationBreakdown,true);
const values=financialCommentValues(task);
assert.equal(values['VALOR TOTAL'],'3.888,30');
assert.equal(values['PARCELAS DESTINADAS AO TITULAR'],'R$ 1.541,78');
const template=FINANCIAL_COMMENT_TEMPLATES.find(item=>item.id==='4')!.template;
const prefixed=financialCommentValues({...task,loteamento:'LOTEAMENTO CAMPO BELLO'});
assert.equal(prefixed['LOTEAMENTO'],'CAMPO BELLO','Avoid repeated LOTEAMENTO in description');
const rendered=renderProcessFinancialComment(template,values,{hasDueDates:schedule.hasDueDates});
assert.match(rendered.text,/SALDO DESTINADO AO TITULAR: R\$ 1\.541,78/);
assert.doesNotMatch(rendered.text,/AS DEMAIS PARCELAS: R\$ 3\.888,30/);
assert.match(rendered.text,/PARC\. 03 DE R\$ 1\.541,78/);
assert.deepEqual(rendered.missing,[]);

const netSchedule={...task,installmentMaintenance:{
 ...task.installmentMaintenance!,totalAmount:1541.78,count:1,
 rows:[{number:1,amountCents:154178,isFixed:true}]
}} as ProcessTask;
const netValues=financialCommentValues(netSchedule);
assert.equal(commentScheduledTotal(netSchedule),undefined,'Net restitution must not be reduced by IPTU twice');
assert.equal(netValues['VALOR TOTAL'],'1.541,78');
assert.equal(netValues['PARCELAS DESTINADAS AO TITULAR'],'','Do not claim a separate remaining balance from a net schedule');
const netRendered=renderProcessFinancialComment(template,netValues,{hasDueDates:false});
assert.doesNotMatch(netRendered.text,/SALDO DESTINADO AO TITULAR|AS DEMAIS PARCELAS/);
assert.deepEqual(netRendered.missing,[]);

const mismatched={...task,installmentMaintenance:{...task.installmentMaintenance!,totalAmount:3888.31}} as ProcessTask;
assert.ok(deriveProcessCommentSchedule(mismatched).warning,'One-cent discrepancy blocks displaying a fabricated distribution');
assert.equal(commentScheduledTotal(mismatched),undefined);
console.log('IPTU/custas/restituição: saldo em centavos, sem repetição e sem dupla dedução OK.');
