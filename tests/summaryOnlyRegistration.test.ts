import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const create=readFileSync('src/components/NewProcessModal.tsx','utf8');
const edit=readFileSync('src/components/EditProcessModal.tsx','utf8');
for(const source of [create,edit]){
 assert.ok(source.includes('Dados operacionais e financeiros'));
 for(const component of ['BilateralRetentionFields','IptuPeriodFields','AdditionalRevenueFields','AdministrativeInstallmentFields','RetentionPercentageInput']){
  assert.ok(!source.includes('<'+component),'Financial editor belongs to its dedicated process tab: '+component);
 }
 assert.ok(!source.includes('validateBilateralRetention('),'Cadastro não exige retenção');
}
const newPayload=create.slice(create.indexOf('const newTaskBase: ProcessTask = {'),create.indexOf('newTaskBase.priority='));
assert.ok(newPayload.includes('customFields:'));
assert.ok(newPayload.includes('processCalculationDate:'));
assert.ok(newPayload.includes('taskName:'));
assert.ok(newPayload.includes('category,'));
assert.ok(newPayload.includes('timers:'));
assert.doesNotMatch(newPayload,/distratoData|agreementData|adminCancellationData|paymentAllocations/);
assert.ok(create.includes('lookupSyncedSale('));
assert.ok(create.includes('findSimilarProcesses('));
assert.ok(create.includes('standardTaskName('));
const editedPayload=edit.slice(edit.indexOf('const updatedTask: ProcessTask = {'),edit.indexOf('if((!renameWithCompany'));
assert.ok(editedPayload.includes('...task'));
assert.doesNotMatch(editedPayload,/distratoData|agreementData|adminCancellationData|paymentAllocations|hasPayment|payment:/);
assert.ok(edit.includes('<FinancialSummary source={task} paymentAllocations={resolvePaymentAllocations(task)}/>'));
assert.ok(!edit.includes('onPaymentAllocationsChange='));
console.log('Cadastro simplificado e preservação dos módulos especializados: OK');
