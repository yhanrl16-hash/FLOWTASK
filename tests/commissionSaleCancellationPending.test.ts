import assert from 'node:assert/strict';
import {test} from 'node:test';
import type {ProcessTask,PendingItem} from '../src/types';
import {COMMISSION_SALE_CANCELLATION_PENDING_ID as ID,COMMISSION_SALE_CANCELLATION_OBSERVATION as LABEL,ensureCommissionSaleCancellationPending as ensure,preserveCommissionSaleCancellationPending as preserve} from '../src/utils/commissionSaleCancellationObservation';
const at='2026-12-22T13:00:00Z',finished='2026-12-22T14:00:00Z';
const task=(category='Distrato Unilateral',pendings:PendingItem[]=[]):ProcessTask=>({id:'sintetico',category,currentStageId:'approved',currentAssignee:'Pessoa teste',currentAssigneeId:'test',pendings} as ProcessTask);
test('uma pendência com ID fixo e texto oficial em todos os tipos',()=>{
 for(const category of ['Distrato Unilateral','Distrato Bilateral','Acordo Jurídico','Outro']){
  const original=task(category),created=ensure(original,at);
  assert.equal(created.pendings.length,1);assert.equal(created.pendings[0].id,ID);assert.equal(created.pendings[0].description,LABEL);
  assert.equal(created.pendings[0].status,'pendente');assert.equal(created.pendings[0].assigneeId,'test');
  assert.equal(original.pendings.length,0);assert.strictEqual(ensure(created,finished),created);
 }
});
test('conclusão anterior ou pendência manual equivalente não é recriada',()=>{
 const created=ensure(task(),at),completed={...created,pendings:created.pendings.map(p=>({...p,status:'concluida' as const,completedAt:finished}))};
 assert.strictEqual(ensure(completed,finished),completed);
 const legacy=task('Acordo Jurídico',[{...completed.pendings[0],id:'manual-1',description:LABEL.toLowerCase().replace(/\.$/,'')}]);
 assert.strictEqual(ensure(legacy,finished),legacy);
});
test('movimentação ou edição não apaga nem cancela pendência ativa',()=>{
 const created=ensure(task(),at),moved={...created,currentStageId:'archive',pendings:[]};
 assert.deepEqual(preserve(created,moved).pendings,created.pendings);
 assert.deepEqual(preserve(created,{...moved,pendings:created.pendings.map(p=>({...p,status:'cancelada' as const}))}).pendings,created.pendings);
});
test('conclusão manual válida é aceita, sem reabertura por snapshot posterior',()=>{
 const created=ensure(task(),at),done={...created,pendings:created.pendings.map(p=>({...p,status:'concluida' as const,completedAt:finished}))};
 assert.deepEqual(preserve(created,done),done);
 assert.deepEqual(preserve(done,created).pendings,done.pendings);
 assert.deepEqual(preserve(done,{...done,pendings:[]}).pendings,done.pendings);
});
test('baixa sem data não é aceita e entrada com data inválida não gera pendência',()=>{
 const original=task();assert.strictEqual(ensure(original,'data inválida'),original);
 const created=ensure(original,at),invalid={...created,pendings:created.pendings.map(p=>({...p,status:'concluida' as const}))};
 assert.deepEqual(preserve(created,invalid).pendings,created.pendings);
 assert.strictEqual(preserve(original,original),original);
});
