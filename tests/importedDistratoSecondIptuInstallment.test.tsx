import assert from 'node:assert/strict';
import React from 'react';
import {renderToStaticMarkup} from 'react-dom/server';
import type {ProcessTask} from '../src/types';
import {importedFinancialBasis} from '../src/utils/importedFinancials';
import {getAdministrativeRefund} from '../src/utils/refundDeductions';
import {buildFinancialSummary} from '../src/utils/financialSummary';
import {confirmedImportedDistratoAllocation} from '../src/utils/confirmedImportedDistratoAllocation';
import {generateOfficialAdministrativeComment} from '../src/utils/officialProcessComment';
import {RefundAllocation} from '../src/components/RefundAllocation';

// Valores sintéticos replicam APENAS a divergência em centavos do diagnóstico,
// sem transferir dados pessoais do processo do usuário para o repositório.
const admin={
 refundBaseAmount:1913.81,iptuPendingAmount:934.37,iptuBaseValue:0,
 iptuAdminRate:0,inspectionCost:339.46,
 costRevenueItems:[{id:'test-cartorio',costTypeId:'notificacao-cartorio',
   description:'Notificação via cartório',period:'',amount:195.80,
   discountFromRefund:true}],
};
const task={
 id:'test-verified-distrato-csv',category:'Distrato Unilateral',
 processNumber:'TEST-CSV-0007',clientId:'TEST',clientName:'CLIENTE EXEMPLO',
 quadra:'01',lote:'02',loteamento:'EXEMPLO',
 adminCancellationData:{...admin,importedFinancials:{
  basis:importedFinancialBasis(admin),distrato:1913.81,
  costs:535.26,provisioned:1378.55,
 }},
 distratoData:{
  paidPrincipalAmount:3099.66,contractInterestAmount:742.44,
  monetaryCorrectionAmount:0,additionAmount:0.52,discountAmount:15,
  assignmentOfRightsAmount:0,retentionPercentage:50,
  totalPaidAmount:3827.62,calculatedRetentionAmount:1913.81,
  outstandingIptuAmount:918.62,outstandingSaleCostsAmount:535.24,
  totalToReceive:459.95,
 },
} as unknown as ProcessTask;
const orig=JSON.stringify(task);
const verified=confirmedImportedDistratoAllocation(task);
assert.ok(verified,'Fechamento consistente do Distrato precisa ser reconhecido');
assert.equal(verified.costs,535.24,'Primeira parcela deve usar as custas da própria composição');
assert.equal(verified.iptu,918.62,'Segunda parcela deve usar IPTU da composição do Distrato');
assert.equal(verified.provisioned,459.95,'Saldo final do Distrato é o valor a devolver');
assert.equal(verified.base,1913.81);
assert.equal(Math.round((verified.costs+verified.iptu+verified.provisioned)*100),191381,
 'A soma das três parcelas deve ser exata em centavos');
assert.equal(verified.csvCosts,535.26,'Preservar diferença de R$ 0,02 nas custas do CSV');
assert.equal(verified.csvProvisioned,1378.55,'Preservar o valor histórico do provisionado importado');
assert.equal(verified.legacyIptuUnverified,934.37,'Não trocar IPTU validado pelo agregado legado');

const originalSummary=buildFinancialSummary(task);
assert.equal(originalSummary.provisioned,459.95,
 'Resumo corrente deve refletir o saldo validado do Distrato, sem perder o CSV original');
assert.equal(getAdministrativeRefund(task).importedFinancials?.provisioned,1378.55);
const html=renderToStaticMarkup(<RefundAllocation source={task}/>);
assert.match(html,/>1ª<\/td><td[^>]*>IPTU em aberto — Tela de Distrato<\/td>/);
assert.match(html,/>2ª<\/td><td[^>]*>Soma das custas — Tela de Distrato<\/td>/);
assert.match(html,/R\$\s*918,62/);
assert.match(html,/R\$\s*459,95/);
assert.match(html,/R\$\s*535,24/);
assert.match(html,/R\$\s*535,26/);
assert.match(html,/R\$\s*934,37/);
assert.match(html,/Conferir antes de autorizar pagamento/);
assert.doesNotMatch(html,/não aparece como parcela de IPTU neste quadro/);
const official=generateOfficialAdministrativeComment(task);
assert.match(official,/^CUSTAS: R\$ 535,24$/m);
assert.match(official,/^IPTU EM ABERTO: R\$ 918,62$/m);
assert.match(official,/^PROVISIONADO: R\$ 459,95$/m);
assert.doesNotMatch(official,/^PROVISIONADO: R\$ 1\.378,55$/m);
assert.doesNotMatch(official,/^IPTU EM ABERTO: R\$ 934,37$/m);
assert.equal(JSON.stringify(task),orig,'A geração não pode alterar nem o CSV nem a Tela de Distrato');

// Fechamento antigo/errado não autoriza apresentação como dívida confirmada.
const inconsistent={...task,distratoData:{...task.distratoData!,totalToReceive:460}} as ProcessTask;
assert.equal(confirmedImportedDistratoAllocation(inconsistent),undefined);
const mismatchedBase={...task,adminCancellationData:{...task.adminCancellationData!,
 importedFinancials:{...task.adminCancellationData!.importedFinancials!,distrato:1900}}} as ProcessTask;
assert.equal(confirmedImportedDistratoAllocation(mismatchedBase),undefined);
const noScreen={...task,distratoData:undefined} as ProcessTask;
assert.equal(confirmedImportedDistratoAllocation(noScreen),undefined);
assert.match(generateOfficialAdministrativeComment(inconsistent),/^PROVISIONADO: R\$ 1\.378,55$/m,
 'Sem validação, preservar o provisionado informado no CSV');

console.log('Distrato importado: 1ª custas, 2ª IPTU e saldo final conferidos; CSV e alerta de R$ 0,02 preservados.');
