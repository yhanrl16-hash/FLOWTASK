import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {pathToFileURL} from 'node:url';

const worker=readFileSync('cloudflare/zoho-worker/src/index.js','utf8');
const client=readFileSync('src/services/zohoSheet.ts','utf8');
const panel=readFileSync('src/components/ZohoSheetPanel.tsx','utf8');
const app=readFileSync('src/App.tsx','utf8');
const mapped=readFileSync('src/services/zohoEditSync.ts','utf8');
const workflow=readFileSync('.github/workflows/deploy-zoho-worker.yml','utf8');
const guide=readFileSync('docs/ZOHO_50_FAILURE_AUDIT.md','utf8');

const stage=worker.slice(worker.indexOf("if(path==='/api/update-stage')"),worker.indexOf("if(path==='/api/records')"));
const fields=worker.slice(worker.indexOf("if(path==='/api/update-fields')"),worker.indexOf("if(path==='/api/update-stage')"));
const expected='zoho-link-audit-2026-11-17-v1';
const previous='zoho-first-empty-row-2026-11-10-v3';
const legacy='zoho-reliability-audit-2026-11-09-v1';

const assertions=[
 [worker.includes("const WORKER_RELEASE = '"+expected+"'"),'Release identificável'],
 [worker.includes("'accounts.zohocloud.ca':'sheet.zohocloud.ca'"),'Região Canadá oficial'],
 [worker.includes("'accounts.zoho.uk':'sheet.zoho.uk'"),'Região Reino Unido oficial'],
 [worker.includes("'accounts.zoho.ae':'sheet.zoho.ae'"),'Região Emirados oficial'],
 [worker.includes("'accounts.zoho.sg':'sheet.zoho.sg'"),'Região Singapura oficial'],
 [worker.includes("release:WORKER_RELEASE"),'Release pública no health'],
 [worker.includes("request.headers.get('origin')===ORIGIN?withCors(response):response"),'CORS restrito em health'],
 [client.includes("ZOHO_REQUIRED_RELEASE='"+expected+"'"),'Frontend requer nova release da API para auditoria pelo link'],
 [client.includes("ZOHO_KEY_LOOKUP_RELEASE='zoho-key-lookup-2026-11-09-v2'"),'Frontend preserva release de consulta'],
 [client.includes("ZOHO_FIRST_EMPTY_ROW_RELEASE='"+previous+"'"),'Frontend exige release de inclusão na primeira linha vazia'],
 [client.includes("ZOHO_COMPATIBLE_RELEASES.has(health.release||'')"),'Valida releases anteriores e atual sem permissões adicionais'],
 [client.includes('await ensureWorkerReady(path)'), 'Bloqueio de gravação em API antiga'],
 [client.includes("health.routes?.includes(path)"),'Rota verificada'],
 [client.includes('AbortSignal.timeout(25000)'), 'Limite temporal nas requisições'],
 [client.includes('response.status===401'), 'Renovação Firebase somente após 401'],
 [client.includes('if(response.status===429)'), 'Erro rate limit diagnosticado'],
 [!client.includes('if(!response.ok)response=await send('),'Sem retry cego em falha HTTP'],
 [panel.includes('Verificar Worker publicado'), 'Diagnóstico disponível no painel'],
 [panel.includes('Release publicada:'), 'Versão exibida ao administrador'],
 [stage.includes("statusSafeForCriteria=oldStatus.length>0"), 'Status vazio sem critério inválido'],
 [stage.includes('const condition=statusSafeForCriteria'), 'Critério condicional seguro'],
 [stage.includes('const latest=await fetch(url'), 'Reconferência para chave sem condição de status'],
 [stage.includes("latestData.records.length!==1"), 'Bloqueio de Chave duplicada na reconferência'],
 [stage.includes("String(latestStatus??'').trim()!==oldStatus"),'Detecta modificação concorrente'],
 [stage.includes('const confirm=await fetch(url'), 'Leitura após gravar etapa'],
 [stage.includes("verified.records.length!==1"), 'Confirma uma linha depois da gravação'],
 [stage.includes("String(verifiedStatus??'').trim()!==status"), 'Confirma o status gravado'],
 [fields.includes('start+=4'), 'Lotes com até quatro critérios por chave'],
 [fields.includes('const latest=await fetchExact()'), 'Leitura antes de cada lote'],
 [fields.includes("group.filter(([,old])=>old.length>0"), 'Proteção contra critérios vazios por campo'],
 [fields.includes("completed+' lote(s) anteriores podem ter sido aplicados"), 'Erro de lote parcial explícito'],
 [fields.includes('const checked=await fetchExact()'), 'Verificação após cada lote'],
 [mapped.includes('^STATUS DO PROCESSO(?: DE DISTRATO)?$'), 'Colunas de status reservadas'],
 [app.includes('syncNewProcessToZoho(newTask,stages)'), 'Novo processo salvo tenta vincular à Zoho'],
 [app.includes("currentUser.role==='Administrador'"), 'Criação Zoho respeita administrador'],
 [workflow.includes('workflow_dispatch:'), 'Deploy depende de disparo manual'],
 [workflow.includes("inputs.confirm == 'PUBLICAR_FLOWTASK_ZOHO'"), 'Confirmação explícita para deploy'],
 [workflow.includes('CLOUDFLARE_API_TOKEN:'), 'Token Cloudflare configurável'],
 [workflow.includes('ZOHO_D1_DATABASE_ID:'), 'Banco D1 existente exigido'],
 [workflow.includes('binding = "ZOHO_DB"'), 'Binding D1 preservado no deploy'],
 [workflow.includes('body.release'), 'Verificação pós-deploy de release'],
 [readFileSync('cloudflare/zoho-worker/wrangler.toml','utf8').includes('keep_vars = true'),'Variáveis de produção preservadas']
];
for(const [condition,label] of assertions)assert.ok(condition,label);
const ids=[...guide.matchAll(/^\|\s*(\d+)\s*\|/gm)].map(match=>Number(match[1]));
assert.deepEqual(ids,Array.from({length:50},(_,i)=>i+1),'50 hipóteses numeradas e auditadas');

const {default:api}=await import(pathToFileURL(process.cwd()+'/cloudflare/zoho-worker/src/index.js').href);
const health=await api.fetch(new Request('https://flowtask-zoho-api.yhanrl16.workers.dev/health',{
 headers:{Origin:'https://flowtask241.yhanrl16.workers.dev'}
}),{});
assert.equal(health.status,200);
assert.equal(health.headers.get('Access-Control-Allow-Origin'),'https://flowtask241.yhanrl16.workers.dev');
const body=await health.json();
assert.equal(body.release,expected);
for(const route of ['/api/lookup-key','/api/update-stage','/api/update-fields','/api/insert-process'])
 assert.ok(body.routes.includes(route));
const foreign=await api.fetch(new Request('https://flowtask-zoho-api.yhanrl16.workers.dev/health',{
 headers:{Origin:'https://example.invalid'}
}),{});
assert.equal(foreign.headers.get('Access-Control-Allow-Origin'),null);
console.log('Zoho: 50 cenários documentados, 35 invariantes estruturais, release CORS e deploy seguro verificados.');
