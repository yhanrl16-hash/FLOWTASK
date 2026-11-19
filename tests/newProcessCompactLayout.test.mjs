import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';

const source=readFileSync('src/components/NewProcessModal.tsx','utf8');
const customer=source.slice(source.indexOf('data-neon-stage="client"'),source.indexOf('data-neon-stage="distrato"'));
assert.match(customer,/grid grid-cols-1 items-start gap-3 lg:grid-cols-3/,'Seção SPC possui coluna independente');
assert.match(customer,/grid min-w-0 grid-cols-1 content-start gap-3 sm:grid-cols-2 lg:col-span-2/,'Campos cadastrais adicionais fluem em coluna independente');
for(const field of ['Verificação de inscrição no SPC','Identificador / Nº do Processo','Data de Cálculo/Processo','CompanyWorkFields','Quadra','Lote']){
 assert.ok(customer.includes(field),'Campo preservado: '+field);
}
assert.ok(customer.indexOf('Verificação de inscrição no SPC')<customer.indexOf('Identificador / Nº do Processo'));
console.log('Cadastro: grupo SPC e identificação em colunas independentes, campos e ordem preservados.');
