import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {firstEmptyZohoRow,readZohoRangeRows,exactZohoKeyRows} from '../cloudflare/zoho-worker/src/index.js';

assert.equal(firstEmptyZohoRow([3,4,6],2),5,'Primeira lacuna, não append ao final');
assert.equal(firstEmptyZohoRow([6,3,4],2),5,'Ordem retornada pela API não altera o resultado');
assert.equal(firstEmptyZohoRow([3,4,5],2),6,'Sem lacunas, utilizar próxima linha física');
assert.equal(firstEmptyZohoRow([],2),3,'Primeira linha após o cabeçalho');
assert.equal(firstEmptyZohoRow([3,65536],2),4,'Linha distante não esconde a primeira lacuna');
assert.throws(()=>firstEmptyZohoRow([3,3],2),/ambíguas/);
assert.throws(()=>firstEmptyZohoRow([2,3],2),/ambíguas/);
assert.throws(()=>firstEmptyZohoRow([3.5],2),/ambíguas/);
assert.throws(()=>firstEmptyZohoRow([65537],2),/ambíguas/);

const contentResult={status:'success',range_details:[{row_details:[
 {row_index:2,column_index:1,content:'Chave'},
 {row_index:2,column_index:5,content:'Status'},
 {row_index:5,column_index:4,content:'',formula:'=IF(A5="", "", "ocupado")'},
 {row_index:6,column_index:3,content:'Registro'},
]}]};
const rows=readZohoRangeRows(contentResult);
assert.equal(rows.length,3);
assert.equal(rows.find(row=>row.index===2).cells.find(cell=>cell.index===5).content,'Status');
assert.equal(rows.find(row=>row.index===5).cells[0].formula,'=IF(A5="", "", "ocupado")');
assert.equal(rows.find(row=>row.index===6).cells[0].content,'Registro');
assert.throws(()=>readZohoRangeRows({status:'failure',range_details:[]}),/confirmou/);
assert.throws(()=>readZohoRangeRows({status:'success',range_details:[{row_details:[{content:'x'}]}]}),/Posição física/);

const worksheet='Consulta Distrato Unilateral';
const found={status:'success',matches_found:4,cells:[
 {row_index:52407,column_index:1,content:'A52407',worksheet_name:worksheet},
 {row_index:100,column_index:2,content:'A52407',worksheet_name:worksheet},
 {row_index:90,column_index:1,content:'A524079',worksheet_name:worksheet},
 {row_index:52407,column_index:1,content:'A52407',worksheet_name:worksheet},
]};
assert.deepEqual(exactZohoKeyRows(found,'A52407',worksheet,2,1),[52407],
 'Só a coluna Chave com correspondência exata conta; repetições na mesma linha não são duplicatas');
assert.deepEqual(exactZohoKeyRows({status:'success',matches_found:0,cells:[]},'A52407',worksheet,2,1),[]);
assert.deepEqual(exactZohoKeyRows({status:'success',matches_found:2,cells:[
 {row_index:40,column_index:1,content:'A52407'},
 {row_index:50,column_index:1,content:'A52407'},
]},'A52407',worksheet,2,1),[40,50],'Duas linhas com a mesma Chave devem ser bloqueadas pelo chamador');
assert.throws(()=>exactZohoKeyRows({...found,matches_found:5},'A52407',worksheet,2,1),/completo/);
assert.throws(()=>exactZohoKeyRows({status:'success',matches_found:1,cells:[
 {row_index:52407,column_index:1,content:'A52407',worksheet_name:'Outra aba'}
]},'A52407',worksheet,2,1),/abas distintas/);

const worker=readFileSync('cloudflare/zoho-worker/src/index.js','utf8');
const insert=worker.slice(worker.indexOf("if(path==='/api/insert-process')"),worker.indexOf("if(path==='/api/update-fields')"));
assert.ok(insert.includes('firstEmptyZohoRow(occupied,headerRow)'), 'Procura primeira lacuna de cima para baixo');
assert.ok(insert.includes("method:'range.content.get'"), 'Confirma também células sem Chave');
assert.ok(insert.includes("method:'worksheet.usedarea'"), 'Respeita área física existente');
assert.ok(insert.includes("method:'find',scope:'worksheet'"), 'Verifica unicidade pela Chave mesmo se Zoho rejeitar critério 2895');
assert.ok(insert.includes("method:'worksheet.csvdata.set'"), 'Escreve na posição física escolhida');
assert.ok(insert.includes("ignore_empty:'true'"), 'Só preenche colunas enviadas');
assert.ok(insert.includes("INSERT OR IGNORE INTO zoho_process_insertions"), 'Mantém trava D1');
assert.ok(insert.includes("if(after.length!==1||after[0]!==first)"), 'Exige confirmação da mesma linha');
assert.ok(!insert.includes("method:'worksheet.records.add'"), 'Não acrescenta ao fim ignorando as lacunas');
assert.ok(!insert.includes("method:'worksheet.records.update'"), 'Não usa atualização por critério em linha existente');
const sync=readFileSync('src/services/zohoProcessInsert.ts','utf8');
assert.ok(sync.includes("rowIndex:result.rowIndex"), 'Exibe a linha confirmada ao usuário');
console.log('Zoho: primeira linha física vazia, preservação de registros, Chave única e verificação da linha confirmadas.');
