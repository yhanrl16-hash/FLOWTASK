import assert from 'node:assert/strict';
import {test} from 'node:test';
import {financialDateScope} from '../src/utils/dashboardFinancialDateScope.ts';
import {resolveDashboardPeriod} from '../src/utils/dashboardPeriodRange.ts';
const now=new Date('2026-12-22T15:00:00Z'),range=resolveDashboardPeriod('month',now);
test('pagamento e aprovação usam dia civil de Brasília',()=>{
 assert.equal(financialDateScope('2026-12-01',range,now),'include');
 assert.equal(financialDateScope('2026-12-01T02:59:59Z',range,now),'outside');
 assert.equal(financialDateScope('2026-12-01T03:00:00Z',range,now),'include');
});
test('programado futuro é permitido; pago futuro não',()=>{
 assert.equal(financialDateScope('2026-12-31',range,now,true),'include');
 assert.equal(financialDateScope('2026-12-31',range,now),'outside');
 assert.equal(financialDateScope('2027-01-01',range,now,true),'outside');
});
test('datas ausentes, inválidas ou sem fuso explícito são separadas',()=>{
 for(const date of [undefined,'','2026-02-29','2026-12-01T10:00:00','2026-02-30T10:00:00Z'])assert.equal(financialDateScope(date,range,now),'undated');
});
test('todo período preserva valores legados',()=>{
 assert.equal(financialDateScope(undefined,{kind:'all'},now),'include');
 assert.equal(financialDateScope(undefined,undefined,now),'include');
});
