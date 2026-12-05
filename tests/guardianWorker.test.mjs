import assert from 'node:assert/strict';
import worker,{verifyAccess} from '../cloudflare/guardian-worker/src/index.js';
const req=new Request('https://flowtask-guardian.yhanrl16.workers.dev/');
assert.equal((await worker.fetch(req,{})).status,503);
assert.equal((await worker.fetch(new Request('https://preview.example.com/'),{})).status,403);
assert.equal(await verifyAccess(req,{ACCESS_AUD:'test',GUARDIAN_ALLOWED_EMAILS:'test@example.com'}),false);
assert.equal((await worker.fetch(req,{ACCESS_AUD:'test',GUARDIAN_ALLOWED_EMAILS:'test@example.com'})).status,403);
assert.equal(await verifyAccess(new Request(req,{headers:{'Cf-Access-Authenticated-User-Email':'test@example.com'}}),{ACCESS_AUD:'test',GUARDIAN_ALLOWED_EMAILS:'test@example.com'}),false);
console.log('Guardian: fechado sem configuração, JWT ausente e cabeçalhos não autenticados rejeitados.');
