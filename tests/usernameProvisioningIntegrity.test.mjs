import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const server=readFileSync('functions/index.js','utf8');
const rules=readFileSync('firestore.rules','utf8');
const access=readFileSync('src/services/accountAccess.ts','utf8');
const gate=readFileSync('src/components/AccessGate.tsx','utf8');
const account=readFileSync('src/components/AccountManagementView.tsx','utf8');

for(const endpoint of ['createUsernameAccount','resetUsernamePassword','completeUsernamePasswordChange']){
 assert.ok(server.includes('exports.'+endpoint+' = onCall('),endpoint);
 assert.ok(access.includes("'"+endpoint+"'"),endpoint+' callable');
}
const create=server.slice(server.indexOf('exports.createUsernameAccount'),server.indexOf('exports.resetUsernamePassword'));
const reset=server.slice(server.indexOf('exports.resetUsernamePassword'),server.indexOf('exports.completeUsernamePasswordChange'));
const complete=server.slice(server.indexOf('exports.completeUsernamePasswordChange'));
assert.ok(create.includes('await requireAdmin(request)') && reset.includes('await requireAdmin(request)'), 'somente administradores provisionam ou redefinem');
assert.ok(!complete.includes('await requireAdmin(request)'),'próprio usuário deve poder mudar a senha');
assert.ok(create.includes('admin.auth().createUser('));
assert.ok(create.includes('admin.auth().setCustomUserClaims('));
assert.ok(create.includes('ft_password_change_required:true'));
assert.ok(reset.includes('revokeRefreshTokens('));
assert.ok(complete.includes('ft_password_change_required:false'));
assert.ok(complete.includes('validUsernamePassword('));
assert.match(rules,/request\.auth\.token\.get\(\s*'ft_password_change_required'\s*,\s*false\s*\)\s*!=\s*true/,'pendência deve negar dados até troca');
assert.ok(gate.includes('UsernamePasswordChangeGate')&&gate.includes('loginWithIdentifier('));
assert.ok(account.includes('UsernameAccountSection'));
assert.ok(!server.includes('db.collection("flowtaskPasswords")'),'nunca guardar senhas no Firestore');
console.log('Login sem e-mail: provisionamento, isolamento no Firebase, regras e troca obrigatória OK.');
