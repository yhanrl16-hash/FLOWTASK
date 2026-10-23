import assert from 'node:assert/strict';
import React from 'react';
import {renderToStaticMarkup} from 'react-dom/server';
import {
  DEFAULT_LOTEAMENTOS, getLoteamentoOptions, loteamentoKey,
  resolveLoteamentoOption, isConfiguredLoteamento,
} from '../src/services/formCatalog';
import {LoteamentoSelect} from '../src/components/LoteamentoSelect';
import {ConfiguredDataLists} from '../src/components/ConfiguredProcessFields';

const storedEmpty={options:{}};
const base=getLoteamentoOptions(storedEmpty);
assert.equal(base.length,14,'Todos os 14 loteamentos padrão devem estar presentes');
assert.deepEqual(base,[...DEFAULT_LOTEAMENTOS]);
assert.equal(base[0],'CAMPO BELLO (ICONE)');
assert.equal(base.at(-1),'LAGUNA III (L6)');

const legacy={
 options:{loteamento:[
  'CAMPO BELLO (ICONE)',
  'JARDIM DOS IPÊS III (A5)',
  '  PARQUE NOVO (PN)  ',
  'parque novo (pn)',
 ]},
};
const merged=getLoteamentoOptions(legacy);
assert.equal(merged.length,15,'Os padrões continuam visíveis e nomes customizados são únicos');
assert.equal(merged.at(-1),'PARQUE NOVO (PN)');
assert.equal(resolveLoteamentoOption('jardim dos ipês iii (a5)',legacy),'JARDIM DOS IPES III (A5)');
assert.equal(resolveLoteamentoOption('parque novo (pn)',legacy),'PARQUE NOVO (PN)');
assert.equal(isConfiguredLoteamento('PARQUE NOVO (PN)',legacy),true);
assert.equal(isConfiguredLoteamento('NÃO CADASTRADO',legacy),false);
assert.equal(isConfiguredLoteamento('',legacy),true,'Campos cadastrais opcionais permanecem opcionais');
assert.equal(loteamentoKey('JARDIM DOS IPÊS  III  (A5)'),loteamentoKey('jardim dos ipes iii (a5)'));

const html=renderToStaticMarkup(<LoteamentoSelect value="CAMPO BELLO (ICONE)" onChange={()=>{}}/>);
assert.match(html,/CAMPO BELLO \(ICONE\)/);
assert.match(html,/LAGUNA III \(L6\)/);
assert.match(html,/selected=""/);

const legacyHtml=renderToStaticMarkup(<LoteamentoSelect value="LOTEAMENTO NÃO PADRONIZADO (ANT)" onChange={()=>{}}/>);
assert.match(legacyHtml,/LOTEAMENTO NÃO PADRONIZADO \(ANT\)/);
assert.match(legacyHtml,/valor do cadastro/);
assert.match(legacyHtml,/Valor existente ou importado/);
const datalists=renderToStaticMarkup(<ConfiguredDataLists/>);
assert.match(datalists,/id="flowtask-option-loteamento"/);
for(const nome of DEFAULT_LOTEAMENTOS) {
  assert.ok(datalists.includes(`value="${nome}"`), `Datalist deve conter: ${nome}`);
}

console.log('Loteamentos: 14 defaults, adição, deduplicação, acentos, dropdown e registro legado.');
