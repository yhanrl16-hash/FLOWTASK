import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import type {ProcessTask} from '../src/types';
import {buildFinancialSummary} from '../src/utils/financialSummary';
import {
 generateOfficialAdministrativeComment,generateOfficialProcessComment,
 synchronizeAdministrativeCommentFinancials,resolveOfficialProcessComment,
} from '../src/utils/officialProcessComment';

// Regressão da divergência vista no FLOWTASK: a taxa administrativa já está
// na 1ª parcela de IPTU e não pode aumentar novamente a 2ª parcela de custas.
const task={
 id:'teste-custas',processNumber:'PROC-TESTE',clientName:'CLIENTE TESTE',
 category:'Distrato Unilateral',
 adminCancellationData:{
  refundBaseAmount:0,
  cartorioCostsAmount:349.71,
  calculationDate:'2026-11-17',
  iptuAdminRate:10,
  iptuRevenueItems:[{
   id:'iptu-2026',year:2026,description:'IPTU 2026',amount:476.69,
   calculationMode:'integral',useCalculationDate:false,
  }],
 },
} as ProcessTask;
const summary=buildFinancialSummary(task);
assert.equal(summary.allocationRows[0].amount,524.36,'IPTU com taxa da 1ª parcela');
assert.equal(summary.allocationRows[1].amount,349.71,'Custas da 2ª parcela');
assert.equal(summary.allocationRows[2].amount,0,'Última parcela deve ser zero quando base é insuficiente');
assert.equal(summary.accountingBalance,-874.07,'Diferença de débitos continua disponível para auditoria');
const comment=generateOfficialAdministrativeComment(task);
assert.match(comment,/CUSTAS: R\$ 349,71\b/,'Comentário utiliza diretamente a 2ª parcela');
assert.match(comment,/IPTU EM ABERTO: R\$ 524,36\b/,'IPTU continua igual à 1ª parcela');
assert.doesNotMatch(comment,/CUSTAS: R\$ 397,3/,'Não repetir taxa de IPTU na soma das custas');
assert.doesNotMatch(comment,/CUSTAS: R\$ 397,38/);
assert.equal(generateOfficialProcessComment(task),comment,'CAPYS e oficial usam a mesma origem');
const updated=synchronizeAdministrativeCommentFinancials(task,
  'IDENTIFICAÇÃO MANUAL\nVALORES\nCUSTAS: R$ 397,37\nIPTU EM ABERTO: R$ 524,36\nPROVISIONADO: R$ 0,00');
assert.match(updated,/CUSTAS: R\$ 349,71\b/,'Atualizar prévia automática antiga');
assert.doesNotMatch(updated,/CUSTAS: R\$ 397,37/);
assert.match(updated,/IDENTIFICAÇÃO MANUAL/,'Não perder narrativa personalizada');
assert.equal(resolveOfficialProcessComment({...task,generatedProcessComment:'TEXTO MANUAL SALVO'},comment),
 'TEXTO MANUAL SALVO','Não reescrever comentários salvos deliberadamente');

// Outras rubricas já são refletidas no resumo financeiro, porém não podem
// somar-se novamente ao campo CUSTAS do comentário.
const increasedFee={...task,adminCancellationData:{...task.adminCancellationData!,iptuAdminRate:15}} as ProcessTask;
assert.equal(buildFinancialSummary(increasedFee).allocationRows[1].amount,349.71);
assert.match(generateOfficialAdministrativeComment(increasedFee),/CUSTAS: R\$ 349,71\b/,
 'Alterar taxa do IPTU não altera custas no comentário');
const additional={...task,adminCancellationData:{...task.adminCancellationData!,
  additionalRevenues:[{id:'taxa-avulsa',description:'Outra despesa registrada',amount:18.32,discountFromRefund:true}]
}} as ProcessTask;
assert.equal(buildFinancialSummary(additional).allocationRows[1].amount,349.71);
assert.match(generateOfficialAdministrativeComment(additional),/CUSTAS: R\$ 349,71\b/,
 'Receitas avulsas não mudam o valor de Soma das custas');

const source=readFileSync('src/utils/officialProcessComment.ts','utf8');
assert.match(source,/secondInstallmentCosts=financial\?\.allocationRows.find\(row=>row.number===2\)\?\.amount/);
assert.doesNotMatch(source,/costCents\+deductedOtherCents\+iptuCostCents\+iptuAdminFeeCents/,
 'Proibir recomposição paralela das custas');
assert.equal(task.adminCancellationData!.cartorioCostsAmount,349.71,'Fonte do processo não foi alterada');
console.log('Comentário Oficial/CAPYS usa 1ª parcela IPTU e 2ª parcela custas sem duplicar taxa nem inventar valores.');
