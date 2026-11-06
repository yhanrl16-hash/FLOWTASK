import assert from 'node:assert/strict';
import type { ProcessTask } from '../src/types';
import { DEFAULT_ADVANCED_SETTINGS, getVariable, renderConfiguredTemplate } from '../src/services/advancedSettings';

const task = {
  customFields: { ' pgto_numnf ': '12345', PGTO_NOMEFORNECEDOR: 'FORNECEDOR ABC LTDA' },
} as unknown as ProcessTask;
const model = 'VALOR DOC. [PGTO_NUMNF] - [PGTO_NOMEFORNECEDOR] REF.';
assert.equal(renderConfiguredTemplate(model, task, DEFAULT_ADVANCED_SETTINGS), 'VALOR DOC. 12345 - FORNECEDOR ABC LTDA REF.');
assert.equal(getVariable(task, 'PGTO_NUMNF'), '12345');
assert.equal(renderConfiguredTemplate(model, { customFields: {} } as ProcessTask, DEFAULT_ADVANCED_SETTINGS), 'VALOR DOC. [PGTO_NUMNF] - [PGTO_NOMEFORNECEDOR] REF.');
assert.equal(renderConfiguredTemplate('[processNumber]', {processNumber:'PROC-9'} as ProcessTask, DEFAULT_ADVANCED_SETTINGS), 'PROC-9');
console.log('Variáveis PGTO e campos legados de comentários: OK.');
