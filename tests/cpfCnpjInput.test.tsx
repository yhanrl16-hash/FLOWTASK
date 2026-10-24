import assert from 'node:assert/strict';
import React from 'react';
import {renderToStaticMarkup} from 'react-dom/server';
import {CpfCnpjInput} from '../src/components/CpfCnpjInput';
import {formatCpfCnpj,normalizeCpfCnpj,documentCaretPosition} from '../src/utils/cpfCnpj';
import {isCpfCnpjCatalogField} from '../src/components/ConfiguredProcessFields';

// Input progression, including editing, clearing, pasting and legacy values.
const cpfSteps=[
 ['',''],['1','1'],['123','123'],['1234','123.4'],
 ['1234567','123.456.7'],['123456789','123.456.789'],
 ['1234567890','123.456.789-0'],['12345678901','123.456.789-01'],
 ['123.456.789-01','123.456.789-01'],
];
for(const [input,expected] of cpfSteps)assert.equal(formatCpfCnpj(input),expected);
assert.equal(normalizeCpfCnpj('123.456.789-01'),'12345678901');
assert.equal(formatCpfCnpj('123456789012'),'12.345.678/9012');
assert.equal(formatCpfCnpj('12345678901234'),'12.345.678/9012-34');
assert.equal(formatCpfCnpj('12.345.678/9012-34'),'12.345.678/9012-34');
assert.equal(formatCpfCnpj('1234567890123456789'),'12.345.678/9012-34','limits CNPJ to 14 positions');
assert.equal(formatCpfCnpj('00000000e08g12'),'00.000.000/E08G-12','2026 alphanumeric CNPJ format');
assert.equal(formatCpfCnpj('00.000.000/E08G-12'),'00.000.000/E08G-12');
assert.equal(formatCpfCnpj('001234abcdeF45'),'00.123.4AB/CDEF-45');
assert.equal(formatCpfCnpj('123-AB'), '12.3AB','letters select the CNPJ mask');
assert.equal(formatCpfCnpj('12345678901','cnpj'),'12.345.678/901');
assert.equal(formatCpfCnpj('123ABC','cpf'),'123','CPF never accepts letters');
assert.equal(formatCpfCnpj('12345678901xyzabc','cnpj'),'12.345.678/901X','non-numeric verifier characters are rejected');
assert.equal(formatCpfCnpj(''),'', 'blank input stays blank');
assert.equal(documentCaretPosition('123.456.789-01',4),5,'caret stays after the fourth actual digit');
assert.equal(documentCaretPosition('12.345.678/9012-34',9),12,'caret follows the ninth CNPJ position');
assert.equal(documentCaretPosition('123.456',0),0);
assert.equal(documentCaretPosition('123.456',99),7);

const masked=renderToStaticMarkup(<CpfCnpjInput value="12345678901" onValueChange={()=>{}} aria-label="CPF do titular"/>);
assert.ok(masked.includes('value="123.456.789-01"'));
assert.ok(masked.includes('maxLength="18"'));
assert.ok(masked.includes('aria-label="CPF do titular"'));
const company=renderToStaticMarkup(<CpfCnpjInput value="00000000E08G12" onValueChange={()=>{}} aria-label="CNPJ"/>);
assert.ok(company.includes('value="00.000.000/E08G-12"'));

for(const label of ['CPF','CNPJ','CPF/CNPJ do cliente','Documento CPF / CNPJ']){
 assert.equal(isCpfCnpjCatalogField(label),true,label);
}
for(const label of ['Chave PIX','CPF / OAB / PIX','Telefone','CPF / chave PIX']){
 assert.equal(isCpfCnpjCatalogField(label),false,label);
}
console.log('Máscara dinâmica: CPF, CNPJ numérico, CNPJ alfanumérico, colagem, cursor e campos configuráveis OK.');
