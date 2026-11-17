import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {exactZohoFindRows} from '../cloudflare/zoho-worker/src/index.js';

const sheet='Consulta Distrato Unilateral';
const found=(cells)=>({status:'success',matches_found:cells.length,cells});
const cell=(index,content,key='Chave')=>({
 row_index:index,content,column_index:1,worksheet_name:sheet,header:key,
});
assert.deepEqual(exactZohoFindRows(found([cell(52407,'A52407')]),'A52407',sheet,2),[52407],
 'Uma linha física distante deve ser encontrada, sem limitar aos primeiros 5000 registros');
assert.deepEqual(exactZohoFindRows(found([cell(400,'A524079'),cell(52407,'A52407')]),'A52407',sheet,2),[52407],
 'Correspondência parcial não vincula outra venda');
assert.deepEqual(exactZohoFindRows(found([cell(52407,'A52407'),cell(52407,'A52407')]),'A52407',sheet,2),[52407],
 'Ocorrências na mesma linha não são chaves duplicadas');
assert.deepEqual(exactZohoFindRows(found([cell(30,'A52407'),cell(45,'A52407')]),'A52407',sheet,2),[30,45],
 'O chamador deve bloquear duas linhas com a mesma Chave');
assert.deepEqual(exactZohoFindRows(found([]),'A52407',sheet,2),[],'Não encontrado não é sucesso');
for(const bad of [
 {status:'failure',matches_found:0,cells:[]},
 {status:'success',matches_found:2,cells:[cell(50,'A52407')]},
 {status:'success',cells:[cell(50,'A52407')]},
 {status:'success',matches_found:1,cells:[{row_index:50,content:'A52407',worksheet_name:'Outra aba'}]},
 {status:'success',matches_found:1,cells:[{row_index:'x',content:'A52407',worksheet_name:sheet}]},
]){
 assert.throws(()=>exactZohoFindRows(bad,'A52407',sheet,2),/Zoho|resultado|busca|Chave|Índice/,
 'Resultados parciais, inválidos ou de outra aba devem permanecer bloqueados');
}
const worker=readFileSync('cloudflare/zoho-worker/src/index.js','utf8');
const lookup=worker.slice(worker.indexOf("if(path==='/api/lookup-key')"),worker.indexOf("if(path==='/api/insert-process')"));
assert.match(lookup,/if\(code==='2895'\)/,'Erro de critério deve funcionar mesmo se a Zoho responder HTTP 200');
assert.match(lookup,/method:'find',scope:'worksheet',worksheet_name:worksheet,search:key/);
assert.match(lookup,/matchingRows.length!==1/,'Chaves duplicadas ou ausentes bloqueiam cadastro');
assert.match(lookup,/records_start_index:String\(expectedRow-headerRow\),count:'1'/,
 'Conferir a linha física na mesma aba');
assert.match(lookup,/checked.row_index!==undefined&&Number\(checked.row_index\)!==expectedRow/);
assert.match(lookup,/actual!==key/,'Preenchimento exige correspondência exata após leitura');
assert.doesNotMatch(lookup,/worksheet.records.update|worksheet.jsondata.append|worksheet.records.add|cell.content.set/,
 'A consulta deve ser inteiramente somente leitura');
assert.match(lookup,/código Zoho /,'Erro deve informar código e HTTP sem expor tokens');
const client=readFileSync('src/services/zohoSheet.ts','utf8');
assert.match(client,/const isLookup=path==='\/api\/lookup-key'/,'Validar release antes de consultar a Chave');
assert.match(client,/if\(!health\.routes\?\.includes\(path\)\)/,'Rota de lookup precisa estar publicada');
assert.match(client,/O cadastro manual permanece disponível|cadastro manual permanece disponível/,'Falha de versão não impede cadastro manual');
assert.match(client,/if\(path==='\/api\/lookup-key'&&\/A Zoho recusou a busca exata pela Chave/,
 'Frontend deve informar quando a falha ainda vem do Worker antigo');
assert.match(client,/new Set\(\[ZOHO_REQUIRED_RELEASE,ZOHO_KEY_LOOKUP_RELEASE,ZOHO_FIRST_EMPTY_ROW_RELEASE\]\)\.has\(health\.release\)/,
 'Versões v2 e v3 com busca alternativa não podem ser classificadas como Worker antigo');
const workflow=readFileSync('.github/workflows/deploy-zoho-worker.yml','utf8');
assert.match(workflow,/workflow_dispatch:/);
assert.match(workflow,/PUBLICAR_FLOWTASK_ZOHO/);
assert.match(workflow,/zoho-link-audit-2026-11-17-v1/);
console.log('Zoho: erro 2895 diagnosticado; busca alternativa read-only, Chave única e linha física confirmada, sem preencher outra venda.');
