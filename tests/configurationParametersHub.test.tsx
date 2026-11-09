import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import React from 'react';
import {renderToStaticMarkup} from 'react-dom/server';
import {
 PARAMETER_SECTIONS,visibleParameterSections,ConfigurationParametersView,
} from '../src/components/ConfigurationParametersView';

const ids:string[]=PARAMETER_SECTIONS.map(item=>item.id);
assert.equal(new Set(ids).size,ids.length,'Cada grupo deve possuir um único editor');
for(const id of [
 'advanced','preferences','rules','appearance','general',
 'report_templates','accounts','stages','audit','imports',
])assert.ok(ids.includes(id),'Configuração sem ponto de acesso no catálogo: '+id);
assert.equal(visibleParameterSections(false).some(item=>item.id==='accounts'),false,
 'Contas não podem aparecer para usuários não administradores');
assert.equal(visibleParameterSections(false).some(item=>item.id==='stages'),false);
assert.equal(visibleParameterSections(false).some(item=>item.id==='imports'),false);
assert.equal(visibleParameterSections(true).length,PARAMETER_SECTIONS.length);
const html=renderToStaticMarkup(<ConfigurationParametersView value="advanced" onChange={()=>{}} isAdmin={true}/>);
assert.match(html,/Pesquisar todos os parâmetros/);
assert.match(html,/aria-selected="true"/);
assert.match(html,/Zoho/);
assert.match(html,/cadastros, modelos e fórmulas|Cadastros, modelos e integrações/);
assert.match(html,/não são migradas automaticamente/);
const app=readFileSync('src/App.tsx','utf8');
const advanced=readFileSync('src/components/AdvancedSettingsView.tsx','utf8');
const preferences=readFileSync('src/components/SystemPreferencesView.tsx','utf8');
assert.match(app,/\['parameters', 'Parâmetros'\]/);
assert.match(app,/settingsTab==='parameters' && <ConfigurationParametersView/);
assert.match(app,/const effectiveSettingsTab=settingsTab==='parameters'\?parameterSection:settingsTab/);
assert.match(app,/effectiveSettingsTab === 'advanced' && <AdvancedSettingsView/);
assert.equal((app.match(/<AdvancedSettingsView /g)||[]).length,1,
 'A edição dos modelos avançados só deve existir numa instância');
assert.match(app,/effectiveSettingsTab === 'preferences' && <SystemPreferencesView/);
assert.match(app,/effectiveSettingsTab === 'rules' && <RulesAndCalcConfigView/);
assert.match(app,/effectiveSettingsTab === 'appearance' && <LayoutThemeSettings/);
assert.match(app,/effectiveSettingsTab === 'imports' && currentUser\.role==='Administrador'/);
assert.match(app,/effectiveSettingsTab === 'accounts' && currentUser\.role === 'Administrador'/);
assert.match(advanced,/localStorage\.setItem\(SETTINGS_KEY, JSON\.stringify\(settings\)\)/,
 'O catálogo continua usando as chaves locais antigas, sem sobrescrever valores');
assert.match(preferences,/doc\(accessDb,'flowtaskSettings','preferences'\)/,
 'Preferências compartilhadas devem continuar no Firestore');
assert.doesNotMatch(app,/<AdvancedSettingsView[^>]*\/>[\s\S]*<AdvancedSettingsView/,
 'Não montar uma cópia de parâmetros avançados em outra aba');
console.log('Parâmetros unificados: grupos acessíveis, edição única, fontes originais preservadas, busca e permissões de navegação OK.');
