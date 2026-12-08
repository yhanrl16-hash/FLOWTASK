import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {appendPaymentModelNotes,buildTaxControlRename,insertSharedPaymentObservation} from '../src/utils/paymentModelManualTexts';
import {buildMunicipalFeeOutputs,defaultMunicipalFeeValues} from '../src/utils/municipalTransferFee';

assert.equal(appendPaymentModelNotes('PGTO DE HONORÁRIOS','Conferido com o financeiro'),
 'PGTO DE HONORÁRIOS\nOBS: Conferido com o financeiro');
assert.equal(appendPaymentModelNotes('TEXTO ORIGINAL','  '),'TEXTO ORIGINAL',
 'Compatibilidade com textos históricos que já possuem observações avulsas');
assert.equal(buildTaxControlRename('LOTEAMENTO LAGUNA I','HONORARIOS ADVOCATICIOS'),
 'LOTEAMENTO LAGUNA I - HONORARIOS ADVOCATICIOS');
assert.equal(buildTaxControlRename('LAGUNA I','HONORÁRIOS: ADVOCATÍCIOS','2026/02'),
 'LAGUNA I - HONORÁRIOS ADVOCATÍCIOS - 2026 02');

const shared='VERIFICAR DIFERENÇA DE REPACTUAÇÃO';
const values={
 ...defaultMunicipalFeeValues(),
 fornecedor:'PREFEITURA MUNICIPAL DE PORTO NACIONAL',
 uf:'TO',
 descricaoTaxa:'DIF DE REPACT IPTU',
 ano:'2023',
 valor:'731,72',
 descricaoInsumo:'NÃO RECUPERÁVEL',
 venda:'1328',
 quadra:'43',
 lote:'01',
 loteamento:'LAGUNA I',
 dataPagamento:'2026-12-15',
 numeroProcessoPagamento:'4937',
};
const outputs=buildMunicipalFeeOutputs(values);
for(const id of ['publico','aPagar','pago']){
 const base=outputs.find(x=>x.id===id)!.text;
 const result=insertSharedPaymentObservation(base,values.ano,shared);
 assert.ok(result.includes('2023 ('+shared+')'),'OBS entra imediatamente após o período em '+id);
 assert.equal(result.split('('+shared+')').length-1,1,'A OBS aparece uma vez em '+id);
 assert.equal(insertSharedPaymentObservation(base,values.ano,'  '),base,
  'OBS vazia preserva saída automática');
}
assert.equal(insertSharedPaymentObservation('REF. IPTU 20230 - QD 1','2023',shared),
 'REF. IPTU 20230 - QD 1','Não alterar partes de anos maiores');
assert.equal(insertSharedPaymentObservation('REF. IPTU 2023','',shared),
 'REF. IPTU 2023','Não inventar período vazio');
assert.equal(insertSharedPaymentObservation('REF. IPTU 2023','2024',shared),
 'REF. IPTU 2023','Não acrescentar OBS no final se o período não existir');
assert.match(insertSharedPaymentObservation('REF. TAXA 2023 A 2025 - QD 1','2023 A 2025',shared),
 /2023 A 2025 \(VERIFICAR DIFERENÇA DE REPACTUAÇÃO\) - QD/);
assert.match(insertSharedPaymentObservation('REF. IPTU 2023 (SEM MULTA) - QD 1','2023',shared),
 /2023 \(VERIFICAR DIFERENÇA DE REPACTUAÇÃO\) \(SEM MULTA\)/);

const ui=readFileSync('src/components/MunicipalTitleFeeGenerator.tsx','utf8');
assert.equal((ui.match(/id="ft-payment-shared-observation"/g)||[]).length,1,
 'Somente um campo OBS deve existir junto aos dados compartilhados');
const sharedSection=ui.slice(ui.indexOf('Dados compartilhados para comentários e renomeação de boletos'),
 ui.indexOf('Salvar todos os comentários'));
assert.ok(sharedSection.includes('ft-payment-shared-observation'),
 'Campo OBS deve estar na seção de dados compartilhados');
assert.match(ui,/sharedObservation/);
assert.match(ui,/modelText\(item.id,item.text\)/);
assert.match(ui,/content:modelText\(item.id,item.text\)/);
assert.doesNotMatch(ui,/ft-payment-obs-\$\{item.id\}/,
 'Cartões de comentários não podem ter campos OBS separados');
assert.doesNotMatch(ui,/Observações manuais — IPTU\/LIXO não recuperável/);
assert.equal((ui.match(/Informações manuais \/ OBS \(opcional\)/g)||[]).length,0,
 'Nenhum cartão adicional deve apresentar OBS duplicada');
assert.doesNotMatch(ui,/extraIptuModel|nonrecoverableText|include-iptu-nonrecoverable/,
 'O modelo adicional removido não pode ser gerado nem salvo novamente por rascunhos antigos.');
assert.match(ui,/id==='arquivo'\?base:/,
 'Não inserir nota dentro do nome de arquivo');
assert.match(ui,/Renomeação para Controle de Tributos/);
assert.match(ui,/onClick=\{\(\)=>void copy\(item.label,item.text\)\}/);
assert.match(ui,/model:'Renomeação para Controle de Tributos',content:taxControlName/);
const resultGrid=ui.slice(ui.indexOf('data-payment-renaming-results="true"'));
assert.match(ui,/id:'boleto',label:'Renomeação dos boletos/);
assert.match(ui,/id:'tributos',label:'Renomeação para Controle de Tributos'/);
assert.match(resultGrid,/data-preview-kind=\{item.id\}/);
assert.doesNotMatch(resultGrid,/Complemento do nome do boleto|Complemento opcional do nome de Controle de Tributos/);
assert.match(sharedSection,/Complemento do nome do boleto/);
assert.match(sharedSection,/Complemento opcional do nome de Controle de Tributos/);
assert.match(ui,/useSessionDraftState\(userId/);
console.log('Pagamento: OBS única por processo, inserida depois do período em todos os comentários, sem modificar nomes de arquivos.');
