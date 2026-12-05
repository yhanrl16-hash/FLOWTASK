import assert from 'node:assert/strict';
import worker,{verifyAccess} from '../cloudflare/guardian-worker/src/index.js';
const req=new Request('https://flowtask-guardian.yhanrl16.workers.dev/');
assert.equal((await worker.fetch(req,{})).status,503);
assert.equal((await worker.fetch(new Request('https://preview.example.com/'),{})).status,403);
assert.equal(await verifyAccess(req,{ACCESS_AUD:'test',GUARDIAN_ALLOWED_EMAILS:'test@example.com'}),false);
assert.equal((await worker.fetch(req,{ACCESS_AUD:'test',GUARDIAN_ALLOWED_EMAILS:'test@example.com'})).status,403);
assert.equal(await verifyAccess(new Request(req,{headers:{'Cf-Access-Authenticated-User-Email':'test@example.com'}}),{ACCESS_AUD:'test',GUARDIAN_ALLOWED_EMAILS:'test@example.com'}),false);
console.log('Guardian: fechado sem configuração, JWT ausente e cabeçalhos não autenticados rejeitados.');

const env={ACCESS_AUD:'test',GUARDIAN_ALLOWED_EMAILS:'test@example.com'};
const verified=(aud,email)=>({access:{aud,getIdentity:async()=>({email})}});
assert.equal(await verifyAccess(req,env,verified('test','test@example.com')),true);
assert.equal((await worker.fetch(req,env,verified('test','test@example.com'))).status,200);
assert.equal((await worker.fetch(new Request(new URL('/style.css',req.url)),env,verified('test','test@example.com'))).status,200);
assert.equal(await verifyAccess(req,env,verified('other','test@example.com')),false);
assert.equal(await verifyAccess(req,env,verified('test','intruder@example.com')),false);
assert.equal(await verifyAccess(req,env,{access:{aud:'test',getIdentity:async()=>{throw Error('unavailable')}}}),false);
assert.equal((await worker.fetch(new Request(req,{method:'POST'}),env,verified('test','test@example.com'))).status,405);
