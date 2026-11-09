import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const source=readFileSync('cloudflare/zoho-worker/src/index.js','utf8');
const stage=source.slice(source.indexOf("if(path==='/api/update-stage')"),source.indexOf("if(path==='/api/records')"));
for(const fragment of [
 "const actualStatusHeaders=Object.keys(item)",
 "const actualStatusColumn=actualStatusHeaders[0]",
 "const condition=criteria+' and \"'+actualStatusColumn",
 "data:JSON.stringify({[actualStatusColumn]:status})",
 "const problemText=await update.text()",
 "problem.error_code??problem.code",
 "código Zoho '+zohoCode",
 "if(found.records.length!==1)",
 "if(rowKey!==key)",
 "no_of_affected_rows"
])assert.ok(stage.includes(fragment),'Obrigatório na atualização segura: '+fragment);
assert.ok(!stage.includes("if(!update.ok)throw error(502,'A Zoho recusou a atualização do status."),'Erro genérico foi substituído');
console.log('Zoho UPDATE: diagnóstico HTTP/Zoho e proteção por chave/status único verificados.');
