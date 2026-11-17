import assert from 'node:assert/strict';
import type {ProcessTask} from '../src/types';
import {buildFinancialSummary} from '../src/utils/financialSummary';
import {
 generateOfficialAdministrativeComment,
 generateOfficialProcessComment,
 synchronizeAdministrativeCommentFinancials,
 resolveOfficialProcessComment,
} from '../src/utils/officialProcessComment';

const task={
 id:'processo-1',category:'Distrato Unilateral',processNumber:'PROC-2026-0117',
 clientId:'210680',clientName:'CLIENTE EXEMPLO',quadra:'10',lote:'43',loteamento:'JARDIM DOS IPÊS',
 adminCancellationData:{
  refundBaseAmount:1000,cartorioCostsAmount:343.19,
  calculationDate:'2026-11-17',iptuAdminRate:10,
  iptuRevenueItems:[{
   id:'iptu-2026',year:2026,period:'2026',description:'IPTU 2026',
   amount:441.04,calculationMode:'integral',useCalculationDate:false,
  }],
  hasInspectionPhoto:true,hasImprovements:false,
 },
} as unknown as ProcessTask;

const first=buildFinancialSummary(task).allocationRows.find(row=>row.number===1);
assert.ok(first,'O parcelamento do distrato deve incluir a 1ª parcela de IPTU');
assert.equal(first.label,'IPTU com taxa administrativa');
assert.equal(first.amount,485.14,'441,04 de IPTU + 44,10 de taxa = 485,14 da primeira parcela');
const official=generateOfficialAdministrativeComment(task);
assert.match(official,/IPTU EM ABERTO: R\$ 485,14\b/,'Comentário reflete o valor exibido na 1ª parcela');
assert.doesNotMatch(official,/IPTU EM ABERTO: R\$ 441,04\b/,'Não usar o IPTU sem taxa');
assert.equal(generateOfficialProcessComment(task),official,'CAPYS e comentário oficial usam a mesma base');
const oldText='VALORES\nCUSTAS: R$ 343,19\nIPTU EM ABERTO: R$ 441,04\nPROVISIONADO: R$ 100,00';
const synced=synchronizeAdministrativeCommentFinancials(task,oldText);
assert.ok(synced.includes('IPTU EM ABERTO: R$ 485,14'),'Texto automático antigo deve atualizar');
assert.ok(!synced.includes('IPTU EM ABERTO: R$ 441,04'));
assert.equal(resolveOfficialProcessComment({...task,generatedProcessComment:'TEXTO PERSONALIZADO'},official),
 'TEXTO PERSONALIZADO','Texto manual já salvo permanece intocado');
assert.equal(task.adminCancellationData!.iptuRevenueItems![0].amount,441.04,'O valor de origem não é alterado');
assert.equal(task.adminCancellationData!.cartorioCostsAmount,343.19,'As custas não são alteradas');
assert.equal(buildFinancialSummary(task).allocationRows[0].amount,485.14,'A geração não modifica o parcelamento');

const noFee={...task,adminCancellationData:{...task.adminCancellationData!,iptuAdminRate:0}} as ProcessTask;
assert.equal(buildFinancialSummary(noFee).allocationRows[0].amount,441.04);
assert.match(generateOfficialAdministrativeComment(noFee),/IPTU EM ABERTO: R\$ 441,04\b/,
 'Sem taxa, o comentário continua igual à primeira parcela');

const noCharge={...task,adminCancellationData:{
 ...task.adminCancellationData!,iptuRevenueItems:[],calculationDate:'',
 iptuPendingAmount:441.04,legacyIptuConfirmed:false,
}} as ProcessTask;
assert.equal(buildFinancialSummary(noCharge).allocationRows[0].amount,0);
assert.match(generateOfficialAdministrativeComment(noCharge),/PARA ESSE DISTRATO NÃO HÁ IPTU EM ABERTO\./,
 'IPTU legado não confirmado não pode gerar uma primeira parcela fictícia');

const updatedFee={...task,adminCancellationData:{...task.adminCancellationData!,iptuAdminRate:15}} as ProcessTask;
const changedInstallment=buildFinancialSummary(updatedFee).allocationRows[0].amount;
assert.equal(changedInstallment,507.20,'Nova taxa afeta a 1ª parcela conforme cálculo vigente');
assert.match(generateOfficialAdministrativeComment(updatedFee),new RegExp('IPTU EM ABERTO: R\\$ 507,20'),
 'Ao recalcular o parcelamento, o comentário acompanha a primeira parcela sem atraso');

console.log('Comentário oficial/CAPYS: IPTU igual à 1ª parcela com taxa, sincronização, legado, sem taxa e integridade financeira OK.');
