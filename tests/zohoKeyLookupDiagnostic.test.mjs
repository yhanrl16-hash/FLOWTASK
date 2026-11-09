import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';

const worker=readFileSync('cloudflare/zoho-worker/src/index.js','utf8');
const update=worker.slice(worker.indexOf("if(path==='/api/update-stage')"),worker.indexOf("if(path==='/api/records')"));
assert.match(update,/if\(!query.ok\)/);
assert.match(update,/HTTP '\+query.status/);
assert.match(update,/problem\.error_code\?\?problem\.code/);
assert.match(update,/Nenhuma célula alterada/);
assert.match(update,/found\.records\.length!==1/);
assert.match(update,/rowKey!==key/);
assert.match(update,/no_of_affected_rows/);
console.log('Worker Zoho: erro seguro de consulta de chave e proteção de linha única verificados.');
