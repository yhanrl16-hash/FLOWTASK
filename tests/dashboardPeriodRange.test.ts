import assert from 'node:assert/strict';
import { test } from 'node:test';
import { resolveDashboardPeriod } from '../src/utils/dashboardPeriodRange.ts';
import type { DashboardPeriod } from '../src/utils/dashboardPeriodSelection.ts';

const now = new Date('2026-12-22T14:30:00Z');
function expectRange(period: DashboardPeriod, from: string, to: string, reference = now) {
  const result = resolveDashboardPeriod(period, reference);
  assert.equal(result.kind, 'range');
  if (result.kind !== 'range') throw new Error('Intervalo esperado');
  assert.equal(result.startDay, from);
  assert.equal(result.endDay, to);
  return result;
}

test('nove períodos predefinidos no calendário de Brasília', () => {
  expectRange('today', '2026-12-22', '2026-12-22');
  expectRange('yesterday', '2026-12-21', '2026-12-21');
  expectRange('week', '2026-12-20', '2026-12-26');
  expectRange('previousWeek', '2026-12-13', '2026-12-19');
  expectRange('month', '2026-12-01', '2026-12-31');
  expectRange('previousMonth', '2026-11-01', '2026-11-30');
  expectRange('last30', '2026-11-23', '2026-12-22');
  expectRange('last90', '2026-09-24', '2026-12-22');
  expectRange('year', '2026-01-01', '2026-12-31');
});

test('todo o período não tem limite artificial', () => {
  assert.deepEqual(resolveDashboardPeriod('all', now), { kind: 'all' });
});

test('domingo inicia a semana e janeiro respeita o ano anterior', () => {
  const sunday = new Date('2027-01-03T12:00:00Z');
  expectRange('week', '2027-01-03', '2027-01-09', sunday);
  expectRange('previousWeek', '2026-12-27', '2027-01-02', sunday);
  expectRange('previousMonth', '2026-12-01', '2026-12-31', sunday);
  expectRange('year', '2027-01-01', '2027-12-31', sunday);
  expectRange('yesterday', '2026-12-31', '2026-12-31', new Date('2027-01-01T12:00:00Z'));
});

test('anos bissextos e não bissextos', () => {
  expectRange('previousMonth', '2024-02-01', '2024-02-29', new Date('2024-03-01T12:00:00Z'));
  expectRange('previousMonth', '2025-02-01', '2025-02-28', new Date('2025-03-01T12:00:00Z'));
});

test('dia local não muda na meia-noite UTC', () => {
  const result = expectRange('today', '2026-12-21', '2026-12-21', new Date('2026-12-22T02:59:59.999Z'));
  assert.equal(result.startMs, Date.parse('2026-12-21T03:00:00Z'));
  assert.equal(result.endExclusiveMs, Date.parse('2026-12-22T03:00:00Z'));
  expectRange('today', '2026-12-22', '2026-12-22', new Date('2026-12-22T03:00:00Z'));
});

test('horário de verão histórico mantém o dia completo, sem fixar UTC-3', () => {
  const result = expectRange('today', '2018-11-04', '2018-11-04', new Date('2018-11-04T12:00:00Z'));
  assert.equal(result.startMs, Date.parse('2018-11-04T03:00:00Z'));
  assert.equal(result.endExclusiveMs, Date.parse('2018-11-05T02:00:00Z'));
  assert.equal(result.endExclusiveMs - result.startMs, 23 * 3600000);
});

test('personalizado inclui integralmente os dias inicial e final', () => {
  const result = resolveDashboardPeriod('custom', now, { from: '2026-12-20', to: '2026-12-22' });
  assert.deepEqual(result, { kind: 'range', startDay: '2026-12-20', endDay: '2026-12-22',
    startMs: Date.parse('2026-12-20T03:00:00Z'), endExclusiveMs: Date.parse('2026-12-23T03:00:00Z') });
  const oneDay = resolveDashboardPeriod('custom', now, { from: '2024-02-29', to: '2024-02-29' });
  assert.equal(oneDay.kind, 'range');
  if (oneDay.kind === 'range') assert.equal(oneDay.endExclusiveMs - oneDay.startMs, 86400000);
});

test('intervalo personalizado ausente, inválido ou invertido não é aplicado', () => {
  assert.deepEqual(resolveDashboardPeriod('custom', now), { kind: 'invalid', reason: 'custom-required' });
  for (const from of ['2026-02-29', '2026-13-01', '2026-04-31', '2026-00-01', '22/12/2026', '0000-01-01']) {
    assert.deepEqual(resolveDashboardPeriod('custom', now, { from, to: '2026-12-31' }), { kind: 'invalid', reason: 'invalid-custom-date' });
  }
  assert.deepEqual(resolveDashboardPeriod('custom', now, { from: '2026-12-22', to: '2026-12-21' }), { kind: 'invalid', reason: 'reversed-custom-range' });
  assert.deepEqual(resolveDashboardPeriod('today', new Date(NaN)), { kind: 'invalid', reason: 'invalid-reference' });
});
