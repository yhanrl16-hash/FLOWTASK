import assert from 'node:assert/strict';
import {compactReportPairs,compactReportDetails,hasReportValue,hasPostedAmount} from '../src/utils/reportRows';
assert.equal(hasReportValue('Não informado'),false);
assert.equal(hasReportValue(''),false);
assert.equal(hasReportValue('Dados reais'),true);
assert.equal(hasPostedAmount(0),false);
assert.equal(hasPostedAmount(0.001),false);
assert.equal(hasPostedAmount(0.01),true);
const rows=compactReportPairs([
 ['Nome:', 'Maria', 'CPF:', 'Não informado'],
 ['Nome:', 'Maria', 'Processo:', 'ADM-10'],
 ['Obra:', '', 'Quadra:', '09'],
]);
assert.equal(rows.length,3);
assert.deepEqual(rows[0],['Nome:','Maria','','']);
assert.deepEqual(rows[1],['Processo:','ADM-10','','']);
assert.deepEqual(rows[2],['Quadra:','09','','']);
const detail=compactReportDetails([['IPTU','2024','R$ 20,00'],['IPTU','2024','R$ 20,00'],['Lixo','','R$ 0,00'],['Nada','',''],['CIP','2025','R$ 4,00']]);
assert.equal(detail.length,3);
console.log('Relatórios: omissão de campos vazios e deduplicação sem eliminar valores válidos OK.');
