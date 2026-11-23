import assert from 'node:assert/strict';
import React from 'react';
import {renderToStaticMarkup} from 'react-dom/server';
import type {ProcessTask} from '../src/types';
import {simulateInstallmentMaintenance} from '../src/utils/installmentMaintenance';
import {getAdministrativeRefund} from '../src/utils/refundDeductions';
import {buildFinancialSummary} from '../src/utils/financialSummary';
import {generateOfficialAdministrativeComment} from '../src/utils/officialProcessComment';
import {
 synchronizeMaintenanceToAdmin,resolveMaintenanceFinancialAllocation,
 withoutStaleMaintenanceAllocation,getMaintenanceFinancialParts
} from '../src/utils/maintenanceAdminSynchronization';
import {RefundAllocation} from '../src/components/RefundAllocation';

const baseline={
 id:'example-mainte-1',processNumber:'PROC-TEST',
 category:'Distrato Unilateral',clientName:'CLIENTE FICTICIO',
 clientId:'TEST',quadra:'07',lote:'03',loteamento:'JARDIM EXEMPLO',
 auditLogs:[],comments:[],
 adminCancellationData:{
  refundBaseAmount:1000,iptuPendingAmount:777.77,legacyIptuConfirmed:false,
  inspectionCost:100,cartorioCostsAmount:0,
  importedFinancials:undefined,
 },
 paymentAllocations:{
  iptu:{paymentDate:'2026-12-12',paymentProcessNumber:'IP-01',amount:15,scheduleConfirmed:true},
  costs:{paymentDate:'2026-12-15',paymentProcessNumber:'C-01',amount:40,scheduleConfirmed:false},
  provisioned:{paymentDate:'',paymentProcessNumber:'P-01',amount:900,scheduleConfirmed:true},
 },
} as unknown as ProcessTask;
const createMaintenance=(total:number,count:number,fixed:Record<number,number>)=>{
 const r=simulateInstallmentMaintenance(total,count,fixed);
 return {totalAmount:total,count,fixedCents:fixed,rows:r.rows,updatedAt:'2026-11-23T17:00:00.000Z'};
};
const maintenance=createMaintenance(1000,3,{1:23000,2:9000});
const before=JSON.stringify(baseline);
const saved=synchronizeMaintenanceToAdmin(baseline,maintenance);
assert.equal(JSON.stringify(baseline),before,'Salvamento deve ser imutável');
assert.equal(saved.installmentMaintenance?.rows[2].amountCents,68000);
assert.equal(saved.adminCancellationData?.refundBaseAmount,1000);
assert.equal(saved.adminCancellationData?.provisionedRefundAmount,680);
assert.equal(saved.adminCancellationData?.iptuPendingAmount,777.77,
 'IPTU legado não discriminado nunca pode ser regravado como débito válido');
assert.equal(saved.adminCancellationData?.inspectionCost,100,
 'Custas originais não podem ser reescritas silenciosamente');
assert.equal(saved.paymentAllocations?.iptu?.amount,230);
assert.equal(saved.paymentAllocations?.costs?.amount,90);
assert.equal(saved.paymentAllocations?.provisioned?.amount,680);
assert.equal(saved.paymentAllocations?.iptu?.paymentDate,'2026-12-12');
assert.equal(saved.paymentAllocations?.costs?.paymentProcessNumber,'C-01');
assert.equal(saved.paymentAllocations?.provisioned?.scheduleConfirmed,false,
 'Mudança do valor deve exigir nova confirmação de agendamento');
assert.equal(saved.paymentAllocations?.iptu?.scheduleConfirmed,false);
const allocation=resolveMaintenanceFinancialAllocation(saved);
assert.ok(allocation,'Espelho vigente tem que ser reconhecido na origem financeira');
assert.deepEqual([allocation.iptuCents,allocation.costsCents,allocation.refundCents],[23000,9000,68000]);
const refund=getAdministrativeRefund(saved);
assert.deepEqual(refund.allocationRows.map(row=>row.amount),[230,90,680]);
assert.equal(refund.finalAmount,680,'O Resumo tem que apresentar saldo da Manutenção');
assert.equal(buildFinancialSummary(saved).provisioned,680,'PDF e relatórios usam o mesmo resumo');
assert.equal(buildFinancialSummary(saved).recordedTotal,100,
 'A receita registrada não pode ser adulterada para esconder uma diferença');
const text=generateOfficialAdministrativeComment(saved);
assert.match(text,/^CUSTAS: R\$ 90,00$/m);
assert.match(text,/^IPTU EM ABERTO: R\$ 230,00$/m);
assert.match(text,/^PROVISIONADO: R\$ 680,00$/m);
const html=renderToStaticMarkup(<RefundAllocation source={saved}/>);
assert.match(html,/IPTU previsto — Manutenção de parcelas/);
assert.match(html,/Custas previstas — Manutenção de parcelas/);
assert.match(html,/R\$\s*680,00/);
assert.match(html,/não confirma débito ou quitação/i);

const changes={...saved,adminCancellationData:{...saved.adminCancellationData!,inspectionCost:120}};
assert.equal(resolveMaintenanceFinancialAllocation(changes),undefined,
 'Mudança posterior nas fontes reais invalida o espelho');
assert.equal(withoutStaleMaintenanceAllocation(changes,changes.adminCancellationData!).maintenanceFinancialAllocation,undefined);
assert.notEqual(getAdministrativeRefund(changes).finalAmount,680,'Não usar planejamento desatualizado');
assert.ok(resolveMaintenanceFinancialAllocation(saved),'As mudanças em outra cópia não afetam a original');
const modifiedRows={...maintenance,rows:maintenance.rows.map(row=>row.number===3?{...row,amountCents:67999}:row)};
assert.throws(()=>synchronizeMaintenanceToAdmin(baseline,modifiedRows),/não conferem/);
const noFixed=createMaintenance(1000,3,{});
const standalone=synchronizeMaintenanceToAdmin(baseline,noFixed);
assert.equal(standalone.adminCancellationData?.maintenanceFinancialAllocation,undefined,
 'Sem rubricas fixadas, não presumir IPTU e custas');
assert.ok(standalone.installmentMaintenance,'Manter simulação genérica sem sincronizar falsas rubricas');
const noTax=synchronizeMaintenanceToAdmin({...baseline,category:'Acordo Jurídico'},maintenance);
assert.equal(noTax.adminCancellationData?.maintenanceFinancialAllocation,undefined,
 'Não presumir rubricas de distrato em acordo jurídico');
const four=createMaintenance(800,4,{1:8500,2:12500,3:40000});
const savedFour=synchronizeMaintenanceToAdmin(baseline,four);
assert.deepEqual(getAdministrativeRefund(savedFour).allocationRows.map(row=>row.amount),[85,125,590],
 'Com mais de 3 parcelas, total restante é restituído; não perder linhas do plano');
assert.equal(savedFour.installmentMaintenance?.count,4);
assert.equal(getMaintenanceFinancialParts(four)?.refundCents,59000);
console.log('Manutenção→ADM: rubricas genéricas, centavos, datas, auditoria, CSV, segurança e relatórios OK.');
