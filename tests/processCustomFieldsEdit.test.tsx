import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import React from 'react';
import {renderToStaticMarkup} from 'react-dom/server';
import {ProcessCustomFields} from '../src/components/ProcessCustomFields';
import {ProcessClientTab} from '../src/components/ProcessClientTab';
import {getUniqueProcessCustomFields} from '../src/utils/processCustomFieldDeduplication';
import type {ProcessTask} from '../src/types';

const fields={'VENDA':'2335','Venda':'2335','CHAVE':'B1E022335','Cidade da obra':'Araporã','INADIMPLENCIA DESDE':'23/04/2026','VALOR A SER PROVISIONADO':'R$ 0,00'};
const labels:Record<string,string>={'Cidade da obra':'Cidade da obra'};
const markup=renderToStaticMarkup(<ProcessCustomFields fields={fields} labels={labels} processType="Distrato Unilateral"
  onSaveField={()=>true} onOpenEdit={()=>{}}/>);
for(const field of getUniqueProcessCustomFields(fields,labels))assert.ok(markup.includes('aria-label="Editar campo '+(labels[field.key]||field.key)+'"'),
 'Cada informação única tem um lápis independente: '+field.label);
assert.equal((markup.match(/(?<![A-Z0-9])2335(?![A-Z0-9])/g)||[]).length,1,'Venda e VENDA não criam cartões de edição duplicados; a chave composta continua preservada');
assert.ok(markup.includes('2335'));
assert.ok(markup.includes('B1E022335'));
assert.ok(markup.includes('R$ 0,00'),'Zero informado permanece visível');
assert.ok(markup.includes('Cidade da obra'),'Campos livres possuem edição pontual');
assert.ok(markup.includes('Abrir edição completa para validar o campo'),'Vínculos críticos não dispensam a validação do editor');
const noEdit=renderToStaticMarkup(<ProcessCustomFields fields={fields} processType="Distrato Unilateral"/>);
assert.ok(!noEdit.includes('aria-label="Editar campo'),'Sem permissão de edição não exibe lápis');

const task={
 id:'p-1',category:'Distrato Unilateral',processType:'Distrato Unilateral',
 clientName:'CLIENTE TESTE',clientId:'224745',enterprise:'B1E02',loteamento:'JARDIM DOS IPES',
 quadra:'10',lote:'44',companySpe:'B1',customFields:fields,customFieldLabels:labels
} as unknown as ProcessTask;
const client=renderToStaticMarkup(<ProcessClientTab task={task} onOpenEdit={()=>{}} onSaveCustomField={()=>true}/>);
assert.ok(client.includes('Informações Específicas do Tipo de Processo'));
assert.ok(client.includes('aria-label="Editar campo Cidade da obra"'));
const detail=readFileSync('src/components/ProcessDetailModal.tsx','utf8');
const summarySection=detail.slice(detail.indexOf("{visibleTab === 'resumo'"),detail.indexOf("{activeTab === 'maintenance'"));
assert.ok(summarySection.includes('aria-label="Editar todas as informações do resumo"'),'Editor do cadastro é acionado em botão único no Resumo');
assert.equal((summarySection.match(/<Pencil/g)||[]).length,1,'Resumo não repete lápis a cada campo');
assert.ok(summarySection.includes('<ProcessClientTab task={task} showCustomFields={false} onSaveSaleModality='),'Resumo cadastral não mostra lápis individuais');
assert.ok(!summarySection.includes('onSaveField='),'Campos específicos do resumo usam o editor único');

const edit=readFileSync('src/components/EditProcessModal.tsx','utf8');
assert.match(edit,/Editar campos importados \/ legados/,'Formulário completo expõe os campos de origem');
assert.match(edit,/Object\.keys\(task\.customFields\|\|\{\}\)\.map/,'Inclui também chaves históricas não configuradas');
assert.match(edit,/value=\{customValues\[key\]\?\?''\}/,'Edição mantém uma única fonte no rascunho cadastral');
assert.match(edit,/customFields: \{\.\.\.task\.customFields,\.\.\.customValues\}/,'Salvamento usa o mecanismo atual de persistência');
assert.match(edit,/action: 'Edição Completa do Processo'/,'A edição única registra a alteração na auditoria');
assert.match(edit,/if\(!onSaveTask\(updatedTask\)\)/,'Falhas de gravação são comunicadas ao usuário');
console.log('Campos importados: lápis único no resumo, editor completo, auditoria e chaves legadas preservadas.');
