import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const folder=readFileSync('src/components/ProcessFolderPathEditor.tsx','utf8');
assert.match(folder,/if\(value===previous\)/,'Não registrar evento para o mesmo caminho');
const diagnostic=readFileSync('src/utils/processDiagnosticLog.ts','utf8');
assert.match(diagnostic,/COMENTÁRIO OFICIAL: custas do texto salvo/);
assert.match(diagnostic,/BASE DE RESTITUIÇÃO: R\$ 0,00/);
assert.match(diagnostic,/CUSTAS INTEGRAIS:/);
console.log('Diagnóstico: auditoria sem mudanças duplicadas e avisos financeiros de conferência disponíveis.');
