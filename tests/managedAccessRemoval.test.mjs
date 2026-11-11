import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';

const backend=readFileSync('functions/index.js','utf8');
const client=readFileSync('src/services/accountAccess.ts','utf8');
const dialog=readFileSync('src/components/accounts/AccountRemovalDialog.tsx','utf8');

const removal=backend.slice(backend.indexOf('exports.removeManagedAccess = onCall'),backend.indexOf('// Username-only sign-in'));
assert.ok(removal.includes('await requireAdmin(request)'), 'A operação continua exclusiva ao administrador validado no servidor');
assert.ok(removal.includes('await batch.commit()'), 'A gravação no Firestore permanece auditada');
assert.ok(removal.includes('await admin.auth().deleteUser(identityUid)'), 'A exclusão Authentication continua obrigatória');
assert.ok(removal.includes('fail("failed-precondition", "REMOÇÃO PARCIAL:'), 'Falha após commit deve informar remoção parcial, não erro genérico');
assert.ok(removal.includes('flowtaskAccessRemovalAudit'), 'Registro de auditoria não pode ser removido');
assert.match(client,/response\.data\?\.deleted!==true/, 'O frontend deve exigir confirmação explícita do backend');
assert.match(client,/if\(code==='functions\/failed-precondition'\)/, 'Erro seguro do backend deve chegar ao usuário');
assert.ok(dialog.includes("disabled={busy||Boolean(error)||confirmation.trim()!=='EXCLUIR'}"),
 'Após falha, impedir envio repetido com o mesmo modal aberto');
console.log('Remoção de acesso: autoria, auditoria e resultado parcial protegidos.');
