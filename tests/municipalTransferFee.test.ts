import assert from 'node:assert/strict';
import type {ProcessTask} from '../src/types';
import {
 buildMunicipalFeeOutputs,defaultMunicipalFeeValues,MUNICIPAL_PREFEITURAS,
} from '../src/utils/municipalTransferFee';

const task={
 clientName:'Cliente Exemplo',quadra:'QD 16',lote:'LT 04',
 loteamento:'LOTEAMENTO CAMPO BELLO (ICONE)',
 customFields:{Venda:'3810'},
} as unknown as ProcessTask;
const defaults=defaultMunicipalFeeValues(task);
assert.equal(defaults.fornecedor,'Cliente Exemplo','Titular deve vir pré-selecionado como fornecedor');
assert.equal(defaults.descricaoInsumo,'');
assert.equal(defaults.descricaoTaxa,'','Natureza não deve ser presumida');
assert.equal(defaults.venda,'3810');
assert.equal(defaults.quadra,'16');
assert.equal(defaults.lote,'04');
assert.equal(defaults.loteamento,'CAMPO BELLO (ICONE)');
assert.equal(defaults.valor,'','não inventar o valor da taxa a partir de outro pagamento');
assert.equal(defaults.numeroDocumento,'');
assert.equal(defaults.numeroProcessoPagamento,'');

const values={
 ...defaults,
 fornecedor:'Prefeitura Municipal de Gurupi',
 descricaoTaxa:'TAXA MUNICIPAL',
 descricaoInsumo:'DESPESAS DE LOTE EM ESTOQUE',
 uf:'TO',
 ano:'2026',
 valor:'R$ 46,10',
 numeroDocumento:'NF-2026-015',
 dataPagamento:'2026-08-10',
 numeroProcessoPagamento:'6412',
};
const results=buildMunicipalFeeOutputs(values);
assert.equal(results.length,4);
for(const result of results)assert.equal(result.text,result.text.toLocaleUpperCase('pt-BR'),`${result.id}: saída integralmente em caixa alta`);
const mixedCase=buildMunicipalFeeOutputs({...values,descricaoTaxa:'Taxa Municipal',loteamento:'Campo Bello'});
for(const result of mixedCase)assert.equal(result.text,result.text.toLocaleUpperCase('pt-BR'),`${result.id}: valores digitados devem ficar em caixa alta`);
for(const result of results)assert.deepEqual(result.missing,[],`${result.id}: campos preenchidos`);
assert.equal(results[0].text,'PGTO DE PREFEITURA MUNICIPAL DE GURUPI - TO REF. - TAXA MUNICIPAL 2026 NO VALOR DE R$ 46,10 - DESCRIÇÃO INSUMO: DESPESAS DE LOTE EM ESTOQUE - VENDA Nº 3810 - QUADRA 16 LOTE 04 - LOTEAMENTO CAMPO BELLO (ICONE).');
assert.equal(results[1].text,'VALOR DOC. [PGTO_NUMNF] - [PGTO_NOMEFORNECEDOR] REF. TAXA MUNICIPAL 2026 - QD 16 LT 04 - LOT. CAMPO BELLO (ICONE)');
assert.equal(results[2].text,'PGTO DOC. [PGTO_NUMNF] - [PGTO_NOMEFORNECEDOR] REF. TAXA MUNICIPAL 2026 - QD 16 LT 04 - LOT. CAMPO BELLO (ICONE)');
assert.equal(results[3].text,'10-08-2026 PREFEITURA MUNICIPAL DE GURUPI PROC 6412 R$ 46,10 - PGTO');
assert.ok(!results[3].text.includes('/'),'nome de arquivo deve ser válido no Windows');

assert.ok(!buildMunicipalFeeOutputs({...values,descricaoTaxa:''})[0].text.includes('TAXA MUNICIPAL'),'Natureza vazia é omitida');
const invalidCategory=buildMunicipalFeeOutputs({...values,descricaoInsumo:'CATEGORIA NÃO CADASTRADA'});
assert.ok(invalidCategory[0].missing.includes('descricaoInsumo'));
assert.ok(!invalidCategory[1].missing.includes('descricaoInsumo'));
assert.ok(!invalidCategory[2].missing.includes('descricaoInsumo'));
const incomplete=buildMunicipalFeeOutputs({...values,numeroDocumento:'',dataPagamento:'',valor:'abc'});
assert.ok(incomplete[0].missing.includes('valor'),'sem valor real deve bloquear público');
assert.ok(!incomplete[0].missing.includes('numeroDocumento'),'público não exige NF');
assert.ok(!incomplete[1].missing.includes('numeroDocumento'),'histórico mantém placeholder NF sem exigir preenchimento');
assert.ok(!incomplete[2].missing.includes('numeroDocumento'),'histórico pago mantém placeholder NF sem exigir preenchimento');
assert.ok(incomplete[1].text.includes('[PGTO_NUMNF] - [PGTO_NOMEFORNECEDOR]'));
assert.ok(incomplete[2].text.includes('[PGTO_NUMNF] - [PGTO_NOMEFORNECEDOR]'));
assert.ok(!incomplete[3].missing.includes('dataPagamento'),'Data vazia é omitida, sem bloquear');
assert.ok(!incomplete[3].text.includes('[DATA DE PAGAMENTO]'));
assert.ok(incomplete[3].missing.includes('valor'),'arquivo exige valor');
const invalidDate=buildMunicipalFeeOutputs({...values,dataPagamento:'2026-02-30'});
assert.ok(invalidDate[3].missing.includes('dataPagamento'),'data impossível não pode ser renomeação pronta');
assert.equal(MUNICIPAL_PREFEITURAS.length,7);
for(const prefeitura of MUNICIPAL_PREFEITURAS){
 const municipalityOutputs=buildMunicipalFeeOutputs({...values,fornecedor:prefeitura.nome,uf:prefeitura.uf});
 assert.deepEqual(municipalityOutputs[0].missing,[],prefeitura.nome);
 for(const output of municipalityOutputs){
  assert.ok(!output.text.includes(prefeitura.codigo),`Código ${prefeitura.codigo} não deve aparecer no comentário ou arquivo`);
 }
 assert.ok(municipalityOutputs[0].text.includes(prefeitura.nome));
}
assert.ok(buildMunicipalFeeOutputs({...values,fornecedor:'FORNECEDOR LIVRE'} )[0].missing.includes('fornecedor'));
assert.ok(buildMunicipalFeeOutputs({...values,uf:'MT'})[0].missing.includes('uf'));
console.log('Taxa municipal: variável de cadastro, comentário público, contabilidade 36/24, arquivo, dados pendentes, valor inválido e data real: OK.');
