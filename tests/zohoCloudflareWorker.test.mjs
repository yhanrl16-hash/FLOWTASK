import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {pathToFileURL} from 'node:url';

const source=readFileSync('cloudflare/zoho-worker/src/index.js','utf8');
for(const fragment of [
 "const PROJECT = 'flowtask-81d5f'",
 "const ORIGIN = 'https://flowtask241.yhanrl16.workers.dev'",
 "const BASE = 'https://flowtask-zoho-api.yhanrl16.workers.dev'",
 "scope:'ZohoSheet.dataAPI.READ,ZohoSheet.dataAPI.UPDATE'",
 "return callback(request,env)",
 "p.aud!==PROJECT",
 "p.iss!==",
 "crypto.subtle.verify('RSASSA-PKCS1-v1_5'",
 "field(profile,'role')!=='Administrador'",
 "getFirestore('flowtaskPolicyAcceptances/'",
 "additionalData:encoder.encode(uid)",
 "DELETE FROM zoho_oauth_states WHERE state_hash=? AND expires_at>? RETURNING uid",
 "ON CONFLICT(uid) DO UPDATE",
 "method:'worksheet.records.fetch'",
 "const LIMIT=5000, PAGE=100",
 "records_start_index:String(nextIndex)",
 ".slice(0,256)",
 "ZOHO_DB",
 "ZOHO_TOKEN_ENCRYPTION_KEY"
])assert.ok(source.includes(fragment),'Worker missing required security feature: '+fragment);
assert.ok(!source.includes("Access-Control-Allow-Origin':'*'"),'Wildcard CORS is not allowed');
assert.ok(source.includes("if(path==='/api/update-stage')"),'A escrita de etapa deve estar em rota restrita');
assert.ok(source.includes("if(path==='/api/lookup-key')"),'A consulta do cadastro precisa buscar a Chave diretamente');
assert.ok(source.includes("if(path==='/api/update-fields')"),'Deve haver sincronização de campos explicitamente mapeados');
for(const check of ["const entries=Object.entries(changes)","const forbidden=","if(found.records.length!==1)","criteria:condition","no_of_affected_rows","const checked=await fetchExact()"])
 assert.ok(source.includes(check),'Proteção de atualização por campo ausente: '+check);

assert.ok(source.includes('result.records.length!==1'),'A busca deve bloquear Chaves duplicadas ou ausentes');
assert.ok(source.includes('Nenhum dado foi preenchido'),'A consulta não deve preencher dados em caso de conflito');

for(const fragment of ['worksheet.records.update','first_match_only','no_of_affected_rows','statusColumn','Chave','if(found.records.length!==1)'])assert.ok(source.includes(fragment),'Proteção de atualização Zoho ausente: '+fragment);
const {default:worker}=await import(pathToFileURL(process.cwd()+'/cloudflare/zoho-worker/src/index.js').href);
const health=await worker.fetch(new Request('https://flowtask-zoho-api.yhanrl16.workers.dev/health'),{});
assert.equal(health.status,200);
const healthData=await health.json();
assert.equal(healthData.ok,true);
assert.equal(healthData.service,'flowtask-zoho-api');
assert.match(healthData.apiVersion,/^\d{4}-\d{2}-\d{2}$/);
for(const route of ['/api/lookup-key','/api/update-stage','/api/update-fields','/api/insert-process'])
 assert.ok(healthData.routes.includes(route),'API deve anunciar a rota '+route);
const missing=await worker.fetch(new Request('https://flowtask-zoho-api.yhanrl16.workers.dev/no-such-route'),{});
assert.equal(missing.status,404);
const maliciousPreflight=await worker.fetch(new Request('https://flowtask-zoho-api.yhanrl16.workers.dev/api/status',{
 method:'OPTIONS',headers:{Origin:'https://malicious.example'}
}),{});
assert.equal(maliciousPreflight.status,403);
assert.equal(maliciousPreflight.headers.get('Access-Control-Allow-Origin'),null);
const approvedPreflight=await worker.fetch(new Request('https://flowtask-zoho-api.yhanrl16.workers.dev/api/status',{
 method:'OPTIONS',headers:{Origin:'https://flowtask241.yhanrl16.workers.dev'}
}),{});
assert.equal(approvedPreflight.status,204);
assert.equal(approvedPreflight.headers.get('Access-Control-Allow-Origin'),'https://flowtask241.yhanrl16.workers.dev');
const wrongMethod=await worker.fetch(new Request('https://flowtask-zoho-api.yhanrl16.workers.dev/api/status',{
 method:'GET',headers:{Origin:'https://flowtask241.yhanrl16.workers.dev'}
}),{});
assert.equal(wrongMethod.status,405);
console.log('Worker Zoho: rotas, CORS, verificação JWT, política de acesso, AES-GCM, state one-time e leitura limitada OK.');
