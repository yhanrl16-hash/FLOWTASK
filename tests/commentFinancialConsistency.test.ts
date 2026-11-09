import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {integerExtenso,moneyExtenso,describeInstallments} from '../src/utils/commentInstallments';
import {buildUnilateralIptuComment,formatCommentBRL,reconcileCommentAmount} from '../src/utils/financialCommentPreview';
import {simulateInstallmentMaintenance} from '../src/utils/installmentMaintenance';

assert.equal(moneyExtenso(1764.51).toUpperCase(),'MIL SETECENTOS E SESSENTA E QUATRO REAIS E CINQUENTA E UM CENTAVOS');
assert.equal(integerExtenso(3),'três');
assert.equal(formatCommentBRL(1764.51),'1.764,51');
const pair=reconcileCommentAmount('1.764,51',['499,17','769,91','769,91']);
assert.equal(pair.amountCents,176451);
assert.equal(pair.sumCents,203899);
assert.equal(pair.mismatch,true);
assert.equal(pair.amountWords,'MIL SETECENTOS E SESSENTA E QUATRO REAIS E CINQUENTA E UM CENTAVOS');
assert.equal(reconcileCommentAmount('1.764,51',['499,17','765,34','500,00']).mismatch,false);
assert.equal(reconcileCommentAmount('1.764,51',['499,17','']).mismatch,false,'Não inventar soma parcial');
assert.equal(describeInstallments([{amount:'499,17',due:''},{amount:'',due:''},{amount:'769,91',due:'2026-11-25'}]),
  'PARC. 1 DE R$ 499,17; PARC. 3 DE R$ 769,91 – VENC. 25/11/2026');

const comment=buildUnilateralIptuComment({
 titular:'LEIDIANE PEREIRA DA SILVA',
 quadra:'50',lote:'56',loteamento:'P4',
 valor:'1.764,51',valorExtenso:pair.amountWords,
 quantidade:'3',quantidadeExtenso:'TRÊS',
 parcelas:'PARC. 1 DE R$ 499,17',
});
assert.match(comment,/NO VALOR DE R\$ 1\.764,51 \(MIL SETECENTOS E SESSENTA E QUATRO REAIS E CINQUENTA E UM CENTAVOS\)/);
assert.doesNotMatch(comment,/\[|ANO\/PERÍODO|PARCELAS DESTINADAS|VENC\. \[/);
const withTax=buildUnilateralIptuComment({anoPeriodo:'2025 A 2026',parcelasIptu:'PARC. 1'});
assert.match(withTax,/REF\. IPTU\/TAXAS ANO 2025 A 2026/);
assert.match(withTax,/PARCELAS DESTINADAS AO IPTU\/TAXAS: PARC\. 1/);
assert.doesNotMatch(withTax,/DEMAIS PARCELAS DESTINADAS/);

// Garante a mesma regra do simulador de manutenção (fechamento exato).
const result=simulateInstallmentMaintenance(1764.51,3,{1:49917});
assert.equal(result.sumCents,176451);
assert.equal(result.rows[0].amountCents,49917);
assert.equal(result.rows.slice(1).reduce((sum,row)=>sum+row.amountCents,0),126534);

const generator=readFileSync('src/components/CommentGeneratorView.tsx','utf8');
const simulation=readFileSync('src/components/SimulationView.tsx','utf8');
assert.match(generator,/financialCommentValues\(selected\)/,
 'Gerador utiliza exclusivamente os valores cadastrados no processo');
assert.match(generator,/finalCommentText\(rendered.text,true\)/,'Preservar marcadores contábeis');
assert.match(generator,/onSaveAllGeneratedComments\(selected.id,entries\)/,'Registrar comentários no histórico');
assert.doesNotMatch(generator,/loadInstallmentMaintenance\(saved\)|simulateInstallmentMaintenance\(saved.totalAmount|reconcileCommentAmount\(amountToDisplay|setCalculationMode\(/,
 'Simulações e manutenção de parcelas devem ficar somente na aba Manutenção');
assert.match(simulation,/onSaveInstallments=\{onSaveInstallments\}/,
 'Manutenção de parcelas continua com único ponto de edição');
console.log('Comentário: centavos/extenso, omissão de dados ausentes e manutenção financeira exclusiva do processo OK.');
