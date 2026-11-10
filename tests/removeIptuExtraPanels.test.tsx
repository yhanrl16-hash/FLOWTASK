import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import React from 'react';
import {renderToStaticMarkup} from 'react-dom/server';
import {IptuPeriodFields} from '../src/components/AdministrativeChargeFields';
import {buildFinancialSummary} from '../src/utils/financialSummary';
import {optionalIptuPeriod} from '../src/utils/administrativeCharges';

const ui=renderToStaticMarkup(<IptuPeriodFields date="2026-07-20" annualBase={600.67} rate={10}
 onDate={()=>{}} onBase={()=>{}} onRate={()=>{}} originalPeriodAmount={625.49}
 originalPeriodAsOf="2026-11-09" onOriginalPeriod={()=>{}}/>);
for(const removed of [
 'Valor integral do IPTU atualizado hoje',
 'Valor correspondente à empresa',
 'Informe o valor do extrato atualizado',
 'Comparação do valor de competência',
 'Divisor do proporcional: ',
])assert.ok(!ui.includes(removed),'Trecho retirado não pode reaparecer: '+removed);
for(const preserved of [
 'Quantidade de dias (inclui o primeiro)',
 'Divisor do proporcional IPTU',
 'Taxa administrativa',
 'Valor devido pelo cliente com a taxa administrativa',
])assert.ok(ui.includes(preserved),'Campo financeiro obrigatório preservado: '+preserved);
const admin=readFileSync('src/components/CancelamentoAdminTab.tsx','utf8');
assert.doesNotMatch(admin,/Valor Anual da Taxa de Lixo \(R\$\)/,
 'O quadro independente de lixo deve sair da interface principal');
assert.doesNotMatch(admin,/IPTU proporcional \+ taxa de lixo proporcional:/);
assert.match(admin,/\(wasteFeeAnnual>0\|\|\(initial\.wasteFeeAnnualAmount\?\?0\)>0\|\|\(initial\.wasteFeeProportionalAmount\?\?0\)>0\)/,
 'Lançamentos legados não zerados devem permanecer conferíveis e editáveis');
assert.match(admin,/Conferir taxa de lixo legada registrada separadamente/);
assert.match(admin,/disabled=\{!canEdit\}/,'Histórico legado deve respeitar permissão de edição');
assert.match(admin,/wasteFeeAnnualAmount:\s*wasteFeeAnnual/,'Não apagar valor anual legado do processo');
assert.match(admin,/wasteFeeProportionalAmount:\s*wasteFeeProportional/,'A origem financeira atual usa o valor preservado');
assert.match(admin,/historicalWasteWithoutAnnual&&!ignoreHistoricalWaste/,
 'Valor proporcional legado sem base anual não pode ser zerado por silêncio');
assert.match(admin,/Confirmo que desejo desconsiderar esse valor proporcional legado ao salvar/,
 'Excluir um valor histórico exige ação explícita');
assert.match(admin,/iptuOriginalPeriodAmount,iptuOriginalPeriodAsOf,saleDate,calculationDate/,
 'Campos históricos da comparação retirada não podem ser apagados ao salvar');
const source={
 category:'Distrato Unilateral' as const,
 distratoData:{totalToReceive:2000},
 adminCancellationData:{
  calculationDate:'2026-07-20',iptuBaseValue:600.67,iptuAdminRate:10,
  wasteFeeAnnualAmount:100,
  wasteFeeProportionalAmount:optionalIptuPeriod('2026-07-20',100,0).proportionalAmount,
 },
};
assert.equal(buildFinancialSummary(source).recordedTotal,
 buildFinancialSummary({...source,adminCancellationData:{...source.adminCancellationData,iptuOriginalPeriodAmount:625.49}}).recordedTotal,
 'Comparação visual retirada não pode alterar receitas financeiras');
assert.notEqual(buildFinancialSummary(source).recordedTotal,
 buildFinancialSummary({...source,adminCancellationData:{...source.adminCancellationData,wasteFeeProportionalAmount:0}}).recordedTotal,
 'Taxa de lixo já cadastrada não pode ser ignorada apenas porque seu bloco foi retirado');
console.log('IPTU/LIXO: quadros redundantes removidos, cálculo preservado, histórico legado acessível e sem dedução fantasma adicional OK.');
