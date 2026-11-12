import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {lookupWorkCode} from '../src/services/companyWorks';
import {saleWorkRowMatches} from '../src/services/saleWorkMatching';
import {findCadastroVenda} from '../src/services/cadastroSheets';
import {mapSyncedSale,safeSheetFields} from '../src/services/syncedSaleLookup';

for(const code of ['A5','A3','A4','P4','PG2','L6']){
 assert.equal(lookupWorkCode(code),code);
}
assert.equal(lookupWorkCode('JARDIM DOS IPES III (A5)'),'A5');
assert.equal(lookupWorkCode('A5 — ARAGUAÍNA/TO · JARDIM DOS IPES III (A5)'),'A5');
assert.equal(lookupWorkCode('A5 — ARAGUAÍNA/TO · JARDIM DOS IPES III'),'A5');
assert.equal(lookupWorkCode('JARDIM DOS IPÊS II (A4)'),'A4');
assert.equal(lookupWorkCode('JARDIM EUROPA (P4)'),'P4');
assert.equal(lookupWorkCode('  jardim dos ipês I ( a3 )  '),'A3');
assert.equal(lookupWorkCode('JARDIM DOS IPES (G6)'),'SPEG6','Apelido G6 resolve o código físico SPEG6');
assert.equal(lookupWorkCode('B1E02'),'B1E02','Código físico da obra não pode virar apelido B1');
assert.equal(lookupWorkCode('SPE G6'),'SPEG6','Código físico cadastrado deve prevalecer');
assert.equal(lookupWorkCode('JARDIM EUROPA'),'', 'Descrição sem código não deve ser usada para localizar venda');
const rowA5={'Cód. obra':'A5','Obra':'JARDIM DOS IPÊS III (A5)','Chave':'A54504','Venda':'4504','Cód. cliente':'78691','Nome do cliente':'Cliente A'};
const rowA4={'Cód. obra':'A4','Obra':'JARDIM DOS IPES II (A4)','Chave':'A44504','Venda':'4504','Cód. cliente':'999','Nome do cliente':'Cliente B'};
assert.equal(saleWorkRowMatches(rowA5,'4504','JARDIM DOS IPES III (A5)'),true);
assert.equal(saleWorkRowMatches(rowA4,'4504','JARDIM DOS IPES III (A5)'),false,'Venda igual em obra diferente não é a mesma linha');
assert.equal(saleWorkRowMatches(rowA5,'4505','A5'),false);
assert.equal(saleWorkRowMatches(rowA5,'A54504','A5'),true);
assert.equal(saleWorkRowMatches({'Código da obra':'A5','Número da venda':'4504'},'4504','A5'),true);
assert.equal(saleWorkRowMatches({'Obra':'JARDIM DOS IPÊS III (A5)','Venda':'4504'},'4504','A5'),true);
assert.equal(saleWorkRowMatches({'Obra':'JARDIM EUROPA','Venda':'4504'},'4504','P4'),false);
const source=readFileSync('src/services/zohoProcessLookup.ts','utf8');
assert.match(source,/saleWorkRowMatches\(row,sale,workCode\)/,'Zoho usa a mesma regra de código da obra');
const google=readFileSync('src/services/cadastroSheets.ts','utf8');
assert.match(google,/saleWorkRowMatches\(row,venda,code\)/,'Google usa a mesma regra de código da obra');
const modal=readFileSync('src/components/NewProcessModal.tsx','utf8');
assert.match(modal,/const workCode=lookupWorkCode\(lookupWork\)/);
assert.match(modal,/Código consultado na planilha:/);
assert.match(modal,/lookupWorkCode\(lookupWork\),saleWorkKey\(saleNumber\)/);
assert.match(modal,/onSelect=\{row=>\{\+\+zohoLookupSequence\.current;setLookupWork\(row\.workCode\)/, 'Selecionar loteamento também deve disparar consulta automática por código');

const oldFetch=globalThis.fetch;
globalThis.fetch=async()=>new Response(JSON.stringify({values:[
 ['Cód. obra','Obra','Chave','Venda','Nome do cliente','Cód. cliente','CPF/CNPJ do cliente'],
 ['A4','JARDIM DOS IPES II (A4)','A44504','4504','Cliente B','999','000'],
 ['A5','JARDIM DOS IPÊS III (A5)','A54504','4504','Cliente A','78691','111'],
]}),{status:200,headers:{'content-type':'application/json'}});
try{
 const found=await findCadastroVenda('test-token','test-sheet','4504','JARDIM DOS IPÊS III (A5)');
 assert.equal(found['Nome do cliente'],'Cliente A');
 assert.equal(found['Cód. obra'],'A5');
 const mapped=mapSyncedSale(found,'Google Sheets','A5','4504');
 assert.equal(mapped.work,'A5');
 assert.equal(mapped.clientId,'78691');
 assert.equal(mapped.clientName,'Cliente A');
 assert.ok(!('CPF/CNPJ do cliente' in mapped.fields),'Dados pessoais não são importados ao processo');
 await assert.rejects(()=>findCadastroVenda('test-token','test-sheet','4505','A5'),/Nenhum cadastro/);
 await assert.rejects(()=>findCadastroVenda('test-token','test-sheet','4504','P4'),/Nenhum cadastro/);
}finally{globalThis.fetch=oldFetch;}
const safe=safeSheetFields({'Nome do cliente':'Nome','CPF/CNPJ':'segredo','Telefone':'restrito','Cód. obra':'A5'});
assert.deepEqual(safe,{'Nome do cliente':'Nome','Cód. obra':'A5'});
console.log('FLOWTASK Venda + Obra: somente código A5/A4/P4, mesma linha, aliases e Google/Zoho sem confundir nomes ou expor documentos.');
