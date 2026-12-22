import assert from 'node:assert/strict';
import { test } from 'node:test';
import { DASHBOARD_PERIOD_OPTIONS, initialDashboardPeriodSelection, selectDashboardPeriod } from '../src/utils/dashboardPeriodSelection.ts';

test('onze opções distintas e seleção inicial de todo o período', () => {
  assert.deepEqual(DASHBOARD_PERIOD_OPTIONS.map(option => option.id), [
    'today', 'yesterday', 'week', 'previousWeek', 'month', 'previousMonth',
    'last30', 'last90', 'year', 'all', 'custom',
  ]);
  assert.deepEqual(initialDashboardPeriodSelection, { selected: 'all', historical: 'month' });
});

test('as opções históricas existentes permanecem funcionais', () => {
  for (const value of ['today', 'week', 'month', 'year']) {
    const next = selectDashboardPeriod(initialDashboardPeriodSelection, value);
    assert.deepEqual(next, { selected: value, historical: value });
  }
});

test('opções ainda não integradas não modificam o gráfico histórico', () => {
  const prior = selectDashboardPeriod(initialDashboardPeriodSelection, 'year');
  for (const value of ['yesterday', 'previousWeek', 'previousMonth', 'last30', 'last90', 'all', 'custom']) {
    assert.deepEqual(selectDashboardPeriod(prior, value), { selected: value, historical: 'year' });
  }
  assert.deepEqual(prior, { selected: 'year', historical: 'year' });
});

test('valor desconhecido não altera seleção', () => {
  assert.equal(selectDashboardPeriod(initialDashboardPeriodSelection, 'invalid'), initialDashboardPeriodSelection);
});
