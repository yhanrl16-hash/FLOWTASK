import assert from 'node:assert/strict';
import { PRESENCE_LOCATIONS, isPresenceLocation, presenceLocationLabel, resolvePresenceLocation } from '../src/utils/presenceLocation';
import { readFileSync } from 'node:fs';

const base = { currentView: 'reports' as const, settingsTab: 'general' as const };
assert.equal(resolvePresenceLocation(base), 'reports');
assert.equal(resolvePresenceLocation({...base, currentView: 'advanced_settings', settingsTab: 'rules'}), 'settings_rules');
assert.equal(resolvePresenceLocation({...base, currentView: 'accounts', settingsTab: 'accounts'}), 'settings_accounts');
assert.equal(resolvePresenceLocation({...base, viewingTask: true}), 'task_view');
assert.equal(resolvePresenceLocation({...base, viewingTask: true, editingTask: true}), 'task_edit');
assert.equal(resolvePresenceLocation({...base, editingTask: true, changingStage: true}), 'task_stage');
assert.equal(resolvePresenceLocation({...base, changingStage: true, transferringTask: true}), 'task_transfer');
assert.equal(resolvePresenceLocation({...base, transferringTask: true, showStageManagerModal: true}), 'stage_manager');
assert.equal(resolvePresenceLocation({...base, showStageManagerModal: true, showGoogleSheetsModal: true}), 'google_sheets');
assert.equal(resolvePresenceLocation({...base, showNewTaskModal: true}), 'task_create');
assert.equal(resolvePresenceLocation(base), 'reports', 'closing overlays restores the underlying section');
for (const value of [undefined, null, '', 'constructor', '__proto__', 'https://example.com', 'Processo 123']) {
  assert.equal(isPresenceLocation(value), false);
  assert.equal(presenceLocationLabel(value), 'Localização não informada');
}
assert.equal(presenceLocationLabel('task_edit'), 'Editando processo');

// Catch drift between the client codes and the allowlist enforced by Firestore.
const rules = readFileSync('firestore.rules', 'utf8');
const ruleList = rules.match(/function validPresenceLocation\(location\)\s*\{\s*return location in \[([\s\S]*?)\];/)?.[1];
assert.ok(ruleList);
const allowed = [...ruleList.matchAll(/'([^']+)'/g)].map(match => match[1]);
assert.deepEqual(allowed.sort(), Object.keys(PRESENCE_LOCATIONS).sort());
console.log('Localização: telas, configurações, prioridade dos modais, fechamento, códigos inválidos e lista Firestore verificados.');
