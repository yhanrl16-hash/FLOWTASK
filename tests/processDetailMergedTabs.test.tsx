import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import React from 'react';
import {renderToStaticMarkup} from 'react-dom/server';
import type {ProcessTask} from '../src/types';
import {ProcessClientTab} from '../src/components/ProcessClientTab';

const modal=readFileSync('src/components/ProcessDetailModal.tsx','utf8');
const overview=readFileSync('src/components/ProcessOverviewTab.tsx','utf8');
const tabsStart=modal.indexOf('role="tablist" aria-label="Abas do processo"');
const tabsEnd=modal.indexOf('].sort(',tabsStart);
assert.ok(tabsStart>0&&tabsEnd>tabsStart,'Navegação do processo identificável');
const tabList=modal.slice(tabsStart,tabsEnd);
assert.match(tabList,/id: 'resumo', label: 'Resumo e dados do cliente'/);
assert.match(tabList,/id: 'etapas', label: 'Etapas, timers e histórico'/);
assert.doesNotMatch(tabList,/id: '(cliente|historico|comentario-padrao)'/,'Abas antigas não devem ser duplicadas');

assert.match(modal,/activeTab==='cliente'\?'resumo'/,'Link legado de cliente abre resumo');
assert.match(modal,/activeTab==='historico'\?'etapas'/,'Link legado de histórico abre etapas');
assert.match(modal,/activeTab==='comentario-padrao'\?'comentarios'/,'Aba oficial legada abre os comentários salvos');
const summaryStart=modal.indexOf("visibleTab === 'resumo' && (");
const summaryEnd=modal.indexOf("visibleTab === 'etapas'",summaryStart);
const summaryMarkup=modal.slice(summaryStart,summaryEnd);
assert.ok(summaryStart>=0&&summaryEnd>summaryStart&&summaryMarkup.indexOf('<ProcessClientTab')>=0&&summaryMarkup.indexOf('<ProcessOverviewTab')<summaryMarkup.indexOf('<ProcessClientTab'),
 'Cadastro e resumo devem compartilhar uma única aba e a mesma tarefa');
assert.equal((modal.match(/<ProcessClientTab/g)||[]).length,1,'Dados do cliente não devem aparecer duplicados');
assert.equal((modal.match(/<ProcessOverviewTab/g)||[]).length,1,'Resumo não deve aparecer duplicado');
assert.equal((modal.match(/visibleTab === 'etapas' &&/g)||[]).length,2,
 'Timers e histórico devem aparecer juntos na aba de etapas');
for(const marker of ['task.timers.map','task.history.map','Comentários gerados e salvos','Linha do Tempo de Movimentações']){
 assert.ok(modal.includes(marker),'Conteúdo histórico preservado: '+marker);
}
assert.ok(modal.includes('handleInsertStandardComment'),'Comentários oficiais já inseridos seguem nos fluxos e histórico');
assert.doesNotMatch(modal,/<ProcessStandardCommentCard/,'Somente a seção visual do comentário oficial foi retirada');
assert.doesNotMatch(overview,/onNavigate\('(cliente|comentario-padrao|historico)'\)/,
 'Atalhos do resumo não devem abrir abas removidas');
assert.match(overview,/onNavigate\('etapas'\)/,'Abrir histórico leva à aba integrada');

const task={clientName:'CLIENTE TESTE',clientId:'4321',enterprise:'OBRA TESTE',
 loteamento:'LOTEAMENTO TESTE',quadra:'12',lote:'03',companySpe:'SPE TESTE'
} as ProcessTask;
const markup=renderToStaticMarkup(<ProcessClientTab task={task}/>);
for(const value of ['CLIENTE TESTE','4321','OBRA TESTE','LOTEAMENTO TESTE','12','03','SPE TESTE']){
 assert.ok(markup.includes(value),'Cadastro deve continuar exibindo '+value);
}
console.log('Detalhe do processo: cadastro+resumo, histórico+etapas e timers, sem excluir comentários ou dados.');
