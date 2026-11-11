import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';

const app=readFileSync('src/App.tsx','utf8');
const manager=readFileSync('src/components/StageManagerModal.tsx','utf8');

// O editor é parte da guia de configuração, sem depender de abrir um modal.
assert.match(app,/effectiveSettingsTab === 'stages'[\s\S]*?<StageManagerModal\s+inline/);
assert.ok(!app.includes('showStageManagerModal'),'O estado de abertura do antigo modal deve ser removido');
assert.ok(!app.includes('Abrir gerenciador de etapas'),'A guia não exige clique adicional');
assert.match(manager,/inline\?: boolean/);
assert.match(manager,/inline = false/);
assert.match(manager,/!inline && <div className="p-4 sm:p-5/);
assert.match(manager,/!inline && <div className="p-4 border-t/);

// Mantém os contratos de segurança e sincronização já existentes.
assert.ok(app.includes('onUpdateStages={handleUpdateStages}'));
assert.ok(app.includes('usedStageIds={tasks.map(task=>task.currentStageId)}'));
assert.ok(manager.includes("const isAdmin = currentUser.role === 'Administrador'"));
assert.ok(manager.includes('usedStageIds.includes(id)'));
assert.ok(manager.includes('Configurar comentário sugestivo'));
console.log('Etapas inline: acesso direto, persistência, permissões e contratos preservados.');
