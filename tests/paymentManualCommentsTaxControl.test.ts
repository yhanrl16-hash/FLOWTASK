import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {appendPaymentModelNotes,buildTaxControlRename} from '../src/utils/paymentModelManualTexts';

assert.equal(appendPaymentModelNotes('PGTO DE HONORÁRIOS','Conferido com o financeiro'),
 'PGTO DE HONORÁRIOS\nOBS: Conferido com o financeiro');
assert.equal(appendPaymentModelNotes('TEXTO ORIGINAL','  '),'TEXTO ORIGINAL',
 'Sem observações o modelo original não muda');
assert.equal(buildTaxControlRename('LOTEAMENTO LAGUNA I','HONORARIOS ADVOCATICIOS'),
 'LOTEAMENTO LAGUNA I - HONORARIOS ADVOCATICIOS');
assert.equal(buildTaxControlRename('LAGUNA I','HONORÁRIOS: ADVOCATÍCIOS','2026/02'),
 'LAGUNA I - HONORÁRIOS ADVOCATÍCIOS - 2026 02',
 'Nome Windows preserva acentuação e remove caracteres inválidos');
const ui=readFileSync('src/components/MunicipalTitleFeeGenerator.tsx','utf8');
assert.match(ui,/Informações manuais \/ OBS \(opcional\)/);
assert.match(ui,/modelText\(item.id,item.text\)/);
assert.match(ui,/content:modelText\(item.id,item.text\)/);
assert.match(ui,/Renomeação para Controle de Tributos/);
assert.match(ui,/onClick=\{\(\)=>void copy\('Renomeação para Controle de Tributos',taxControlName\)\}/);
assert.match(ui,/model:'Renomeação para Controle de Tributos',content:taxControlName/);
assert.match(ui,/manualModelNotes.iptu/);
assert.match(ui,/useSessionDraftState<Record<string,string>>/);
console.log('Pagamento: OBS isoladas por modelo, prévias/cópias/salvamento e nome de Controle de Tributos verificados.');
