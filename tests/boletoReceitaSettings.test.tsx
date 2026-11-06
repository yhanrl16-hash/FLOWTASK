import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import React from 'react';
import {renderToStaticMarkup} from 'react-dom/server';
import {
 BOLETO_RECEITA_SETTINGS_KEY,BOLETO_RECEITA_TEMPLATE,
 BOLETO_RECEITA_TOKENS,defaultBoletoReceitaSettings,loadBoletoReceitaSettings,
 saveBoletoReceitaSettings,resetBoletoReceitaSettings,
 validateBoletoReceitaTemplate,
} from '../src/utils/boletoReceitaSettings';
import {formatBoletoReceitaName} from '../src/utils/attachmentFilename';
import type {BoletoReceitaNameFields} from '../src/utils/attachmentFilename';
import {BoletoReceitaTemplateSettings} from '../src/components/BoletoReceitaTemplateSettings';
import {BoletoReceitaRenamer} from '../src/components/BoletoReceitaRenamer';

const memory=new Map<string,string>();
(globalThis as any).localStorage={
 getItem:(k:string)=>memory.get(k)||null,
 setItem:(k:string,v:string)=>{memory.set(k,v);},
 removeItem:(k:string)=>{memory.delete(k);},
};
const fields:BoletoReceitaNameFields={
 quadra:'02',lote:'38',obra:'A3',receitaTipo:'IPTU',
 receitaAnoInicial:'2026',receitaAnoFinal:'2026',vencimento:'2026-11-25',
};
const defaultName=formatBoletoReceitaName(fields);
assert.equal(defaultName,'BOLETO QD 02 LT 38 A3 RECEITA IPTU 2026 VENC 25-11-2026');
assert.equal(loadBoletoReceitaSettings().template,BOLETO_RECEITA_TEMPLATE);
const customTemplate='ARQUIVO [obra] - QD [quadra] LT [lote] - [receitaTipo] - [periodoReceita] - VENCIMENTO [vencimento]';
validateBoletoReceitaTemplate(customTemplate);
assert.equal(formatBoletoReceitaName(fields,customTemplate),
 'ARQUIVO A3 - QD 02 LT 38 - IPTU - 2026 - VENCIMENTO 25-11-2026');
assert.equal(formatBoletoReceitaName({...fields,receitaTipo:'LIXO',receitaAnoInicial:'2025'},customTemplate),
 'ARQUIVO A3 - QD 02 LT 38 - LIXO - 2025 A 2026 - VENCIMENTO 25-11-2026');
assert.throws(()=>validateBoletoReceitaTemplate('BOLETO [quadra]'),/variável \[lote\]/);
assert.throws(()=>validateBoletoReceitaTemplate(BOLETO_RECEITA_TEMPLATE+' [quadra]'),/exatamente uma vez/);
assert.throws(()=>validateBoletoReceitaTemplate(BOLETO_RECEITA_TEMPLATE+' [chaveDesconhecida]'),/não reconhecida/);
assert.throws(()=>validateBoletoReceitaTemplate(BOLETO_RECEITA_TEMPLATE+' [quebra'),/Use variáveis entre colchetes/);
assert.throws(()=>validateBoletoReceitaTemplate(''),/padrão/);
assert.throws(()=>validateBoletoReceitaTemplate(BOLETO_RECEITA_TEMPLATE+'\nARQUIVO'),/única linha/);
assert.equal(BOLETO_RECEITA_TOKENS.length,6);
saveBoletoReceitaSettings({template:customTemplate,revenueTypes:['IPTU','LIXO','TAXA PERSONALIZADA']});
assert.equal(memory.has(BOLETO_RECEITA_SETTINGS_KEY),true);
assert.deepEqual(loadBoletoReceitaSettings().revenueTypes,['IPTU','LIXO','TAXA PERSONALIZADA']);
assert.equal(loadBoletoReceitaSettings().template,customTemplate);
assert.throws(()=>saveBoletoReceitaSettings({template:customTemplate,revenueTypes:['IPTU','iptu']}),/repetidos/);
assert.equal(loadBoletoReceitaSettings().template,customTemplate,'Configuração anterior preservada após falha de salvamento');
memory.set(BOLETO_RECEITA_SETTINGS_KEY,'{"template":"inválido","revenueTypes":[]}');
assert.equal(loadBoletoReceitaSettings().template,BOLETO_RECEITA_TEMPLATE,'Configuração inválida reverte ao modelo seguro');
memory.set(BOLETO_RECEITA_SETTINGS_KEY,'dados inválidos');
assert.equal(loadBoletoReceitaSettings().template,BOLETO_RECEITA_TEMPLATE,'JSON inválido não quebra gerador');

saveBoletoReceitaSettings({template:customTemplate,revenueTypes:['IPTU','LIXO']});
const editor=renderToStaticMarkup(<BoletoReceitaTemplateSettings isAdmin/>);
assert.match(editor,/Configurações — Renomeação de Boleto Receita/);
assert.match(editor,/Padrão editável do nome do boleto/);
assert.match(editor,/Editar tipos de receita do boleto/);
assert.match(editor,/Salvar configurações do boleto/);
assert.match(editor,/Restaurar modelo original/);
const viewer=renderToStaticMarkup(<BoletoReceitaTemplateSettings isAdmin={false}/>);
assert.match(viewer,/aria-label="Padrão editável do nome do boleto" disabled=""/);
assert.match(viewer,/Salvar configurações do boleto/);
assert.match(viewer,/<button[^>]*disabled=""[^>]*>Salvar configurações do boleto/);
const renamer=renderToStaticMarkup(<BoletoReceitaRenamer userId="admin" tasks={[]} isAdmin/>);
assert.match(renamer,/Editar configurações do boleto/);
assert.match(renamer,/Padrão ativo: /);
const nonAdmin=renderToStaticMarkup(<BoletoReceitaRenamer userId="viewer" tasks={[]}/>);
assert.doesNotMatch(nonAdmin,/Editar configurações do boleto/);
resetBoletoReceitaSettings();
assert.equal(memory.has(BOLETO_RECEITA_SETTINGS_KEY),false);
assert.deepEqual(loadBoletoReceitaSettings(),defaultBoletoReceitaSettings());
const app=readFileSync('src/App.tsx','utf8');
const simulation=readFileSync('src/components/SimulationView.tsx','utf8');
const generator=readFileSync('src/components/CommentGeneratorView.tsx','utf8');
const central=readFileSync('src/components/AdvancedSettingsView.tsx','utf8');
assert.match(app,/isAdmin=\{currentUser\.role==='Administrador'\}/);
assert.match(simulation,/<CommentGeneratorView[^>]*isAdmin=\{isAdmin\}/);
assert.match(generator,/<BoletoReceitaRenamer[^>]*isAdmin=\{isAdmin\}/);
assert.match(central,/<BoletoReceitaTemplateSettings isAdmin=\{isAdmin\}/);
console.log('Configuração de boleto: padrão editável e salvo, receita personalizada, período único, validações, restauração e acesso admin OK.');
