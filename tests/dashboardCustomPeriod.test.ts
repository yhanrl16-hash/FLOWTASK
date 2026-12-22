import assert from 'node:assert/strict';
import { test } from 'node:test';
import { initialCustomPeriod, editCustomPeriod, applyCustomPeriod, clearCustomPeriod, customPeriodHasUnappliedChanges, formatCustomPeriodDay } from '../src/utils/dashboardCustomPeriod.ts';

const now = new Date('2026-12-22T14:30:00Z');
const draft = (from: string, to: string) => editCustomPeriod(editCustomPeriod(initialCustomPeriod(), 'from', from), 'to', to);

test('digitar datas não aplica o intervalo', () => {
  const state = draft('2026-12-01', '2026-12-22');
  assert.equal(state.applied, null);
  assert.deepEqual(state.draft, { from: '2026-12-01', to: '2026-12-22' });
});
test('aplicar confirma intervalo inclusivo conforme função central', () => {
  const state = applyCustomPeriod(draft('2026-12-22', '2026-12-22'), now);
  assert.deepEqual(state.applied, { kind: 'range', startDay: '2026-12-22', endDay: '2026-12-22', startMs: Date.parse('2026-12-22T03:00:00Z'), endExclusiveMs: Date.parse('2026-12-23T03:00:00Z') });
  assert.equal(state.error, '');
  assert.equal(customPeriodHasUnappliedChanges(state), false);
});
test('datas ausentes, inválidas e invertidas não são aplicadas', () => {
  for (const [from, to, expected] of [
    ['', '2026-12-22', 'Informe a data inicial e a data final.'],
    ['2026-12-01', '', 'Informe a data inicial e a data final.'],
    ['2026-02-29', '2026-12-22', 'Informe datas válidas.'],
    ['2026-12-22', '2026-12-01', 'A data final não pode ser anterior à inicial.'],
  ]) {
    const state = applyCustomPeriod(draft(from, to), now);
    assert.equal(state.applied, null);
    assert.equal(state.error, expected);
  }
});
test('rascunho inválido preserva último intervalo aplicado', () => {
  const previous = applyCustomPeriod(draft('2026-12-01', '2026-12-22'), now);
  const changed = editCustomPeriod(previous, 'to', '2026-11-30');
  assert.equal(customPeriodHasUnappliedChanges(changed), true);
  const rejected = applyCustomPeriod(changed, now);
  assert.equal(rejected.applied, previous.applied);
  const valid = applyCustomPeriod(editCustomPeriod(rejected, 'to', '2026-12-25'), now);
  assert.equal(valid.applied?.endDay, '2026-12-25');
  assert.equal(valid.error, '');
});
test('limpar remove campos, seleção aplicada e mensagem de erro', () => {
  const state = clearCustomPeriod();
  assert.deepEqual(state, { draft: { from: '', to: '' }, applied: null, error: '' });
  assert.equal(customPeriodHasUnappliedChanges(state), false);
});
test('datas civis validadas são exibidas no formato brasileiro', () => {
  assert.equal(formatCustomPeriodDay('2024-02-29'), '29/02/2024');
});
