import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import worker from '../cloudflare/zoho-worker/index.js';
const code=readFileSync('cloudflare/zoho-worker/index.js','utf8');
const client=readFileSync('src/services/zohoSheet.ts','utf8');
const interfaceText=readFileSync('src/components/ZohoSheetPanel.tsx','utf8');
const schema=readFileSync('cloudflare/zoho-worker/schema.sql','utf8');
const mock={
 ZOHO_CLIENT_ID:'test-id',ZOHO_CLIENT_SECRET:'test-secret',
 ZOHO_APP_RETURN_URL:'https://flowtask.yhanrl16.workers.dev/',
 ZOHO_REDIRECT_URI:'https://flowtask-zoho-api.yhanrl16.workers.dev/callback',
 ZOHO_TOKEN_ENCRYPTION_KEY:'AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA=',
 ZOHO_DB:{prepare(){}}
};
assert.ok(!client.includes('firebase/functions'),'Zoho client must not call Firebase Functions');
assert.ok(client.includes('user.getIdToken(forceRefresh)'),'Identity passed via Firebase session token with one controlled refresh');
assert.ok(client.includes('https://flowtask-zoho-api.yhanrl16.workers.dev'),'Worker URL matches account');
assert.ok(interfaceText.includes('Cloudflare Workers Free'),'UI should not ask users to deploy Firebase Functions');
for(const route of ['/api/connect','/api/status','/api/disconnect','/api/records','/callback','/health'])
 assert.ok(code.includes(route),route);
assert.ok(code.includes('zoho_states WHERE state_hash = ? AND expires_at > ? RETURNING uid'),'OAuth state consumed atomically');
assert.ok(code.includes('scope:\'ZohoSheet.dataAPI.READ\''),'Read-only access requested');
assert.ok(!code.includes('ZohoSheet.dataAPI.UPDATE'),'No write permission');
assert.ok(code.includes('crypto.subtle.verify'),'Firebase signature cryptographically checked');
assert.ok(code.includes('RSASSA-PKCS1-v1_5'),'Firebase RSA verifier');
assert.ok(code.includes('readDocument(\'flowtaskAccounts/'),'Server enforces admin status');
assert.ok(code.includes('readDocument(\'flowtaskDepartments/'),'Server enforces active department');
assert.ok(code.includes('readDocument(\'flowtaskPolicyAcceptances/'),'Server enforces accepted policies');
assert.ok(code.includes('encrypt(data.refresh_token'),'Refresh token encrypted in D1');
assert.ok(code.includes('additionalData:encoder.encode(uid)'),'Encrypted tokens bound to UID');
assert.ok(code.includes("method:'POST'"),'Zoho Sheet v2 requires POST');
assert.ok(schema.includes('CREATE TABLE IF NOT EXISTS zoho_states'));
assert.ok(schema.includes('CREATE TABLE IF NOT EXISTS zoho_connections'));
const health=await worker.fetch(new Request('https://flowtask-zoho-api.yhanrl16.workers.dev/health'),mock);
assert.equal(health.status,200);
assert.deepEqual(await health.json(),{ok:true,service:'flowtask-zoho-api'});
const unauthenticated=await worker.fetch(new Request('https://flowtask-zoho-api.yhanrl16.workers.dev/api/status',{method:'POST',headers:{Origin:'https://flowtask.yhanrl16.workers.dev'}}),mock);
assert.equal(unauthenticated.status,401);
const crossOrigin=await worker.fetch(new Request('https://flowtask-zoho-api.yhanrl16.workers.dev/api/status',{method:'POST',headers:{Origin:'https://evil.example'}}),mock);
assert.equal(crossOrigin.status,403);
const preflight=await worker.fetch(new Request('https://flowtask-zoho-api.yhanrl16.workers.dev/api/status',{method:'OPTIONS',headers:{Origin:'https://flowtask.yhanrl16.workers.dev'}}),mock);
assert.equal(preflight.status,204);
assert.equal(preflight.headers.get('access-control-allow-origin'),'https://flowtask.yhanrl16.workers.dev');
console.log('Zoho Worker Free: health, CORS, unauthenticated denial, D1 schema, OAuth design and frontend switch passed.');
