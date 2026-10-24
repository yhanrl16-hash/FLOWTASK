import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const fn=readFileSync('functions/index.js','utf8');
const rules=readFileSync('firestore.rules','utf8');
const access=readFileSync('src/services/accountAccess.ts','utf8');
const ui=['src/components/AccountManagementView.tsx','src/components/accounts/AccountUsersTable.tsx','src/components/accounts/AccountInvitationsSection.tsx','src/components/accounts/AccessRequestsSection.tsx','src/components/accounts/AccountRemovalDialog.tsx'].map(path=>readFileSync(path,'utf8')).join('\n');
assert.ok(fn.includes('exports.removeManagedAccess = onCall('),'Deletion only in authenticated Firebase Cloud Function');
const method=fn.slice(fn.indexOf('exports.removeManagedAccess = onCall('));
assert.ok(method.includes('await requireAdmin(request)'), 'Server validates administrator');
assert.ok(method.includes('email === "yhanrl16@gmail.com"'),'Primary admin cannot be removed');
assert.ok(method.includes('uid === request.auth.uid'),'No self deletion');
for(const collection of ['flowtaskAccounts','flowtaskInvitations','flowtaskAccessRequests','flowtaskSecureInvitations']){
 assert.ok(method.includes(collection),`Removes linked ${collection} documents`);
}
assert.ok(method.includes('admin.auth().deleteUser('),'Firebase Auth identity deletion is server-side');
assert.ok(method.includes('flowtaskAccessRemovalAudit'),'Deletion audit retained');
assert.ok(method.includes('kind !== "account" && !matchingAccounts.empty'),'Invite-only removal cannot delete active user');
assert.ok(ui.includes('Excluir convite')&&ui.includes('Excluir solicitação')&&ui.includes('Excluir usuário'));
assert.ok(ui.includes("confirmation.trim()!=='EXCLUIR'"),'Explicit confirmation');
assert.ok(access.includes('httpsCallable'),'Frontend uses authenticated callable');
assert.ok(!rules.includes('secondAdminBootstrap()'),'Deleted secondary admin cannot self-bootstrap');
assert.ok(rules.includes('function acceptedPolicy()'),'Authentication/privacy access conditions remain');
assert.ok(rules.includes('allow read,write: if false;'),'Firestore fallback deny');
console.log('Exclusão administrativa: autorização, confirmação, convites, solicitações, Firebase Auth e proteção do administrador principal OK.');
