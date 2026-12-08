import assert from 'node:assert/strict';
import React from 'react';
import {renderToStaticMarkup} from 'react-dom/server';
import {SimulationView} from '../src/components/SimulationView';
import {Sidebar} from '../src/components/Sidebar';
import {RealTimeSimulatorView} from '../src/components/RealTimeSimulatorView';
import {RulesAndCalcConfigView} from '../src/components/RulesAndCalcConfigView';
import {resolveSimulationTab,SIMULATION_TABS} from '../src/utils/simulationNavigation';
import {resolvePresenceLocation} from '../src/utils/presenceLocation';
import {readFileSync} from 'node:fs';
(globalThis as any).localStorage={getItem:()=>null};
assert.equal(resolveSimulationTab('comment_generator','realtime'),'comments');
assert.equal(resolveSimulationTab('installment_maintenance','comments'),'installments');
assert.equal(resolveSimulationTab('simulation','realtime'),'realtime');
assert.equal(resolveSimulationTab('simulation','inválido'),'comments');
const user={id:'u',name:'Operador',role:'Administrador'} as any;
for(const currentView of ['simulation','comment_generator','installment_maintenance'] as const){
 const html=renderToStaticMarkup(<Sidebar currentView={currentView} onSelectView={()=>{}} currentUser={user} tasks={[]} now={new Date()} stages={[]}/>);
 assert.match(html,/Simulação/);assert.ok(!html.includes('Gerador de Comentários'));assert.ok(!html.includes('Manutenção de parcelas'));
 assert.match(html,/aria-current="page"/);
 assert.match(html,/role="group" aria-label="Ferramentas do Workspace"/);
}
for(const tab of SIMULATION_TABS){
 const html=renderToStaticMarkup(<SimulationView tasks={[]} userId="u" tab={tab.id} onTabChange={()=>{}}/>);
 assert.equal((html.match(/role="tab"/g)||[]).length,4);
 assert.equal((html.match(/role="tabpanel"/g)||[]).length,4,'Ferramentas permanecem montadas ao alternar');
 assert.equal((html.match(/hidden=""/g)||[]).length,3);
 assert.match(html,new RegExp('id="simulation-tab-'+tab.id+'"[^>]*aria-selected="true"'));
 assert.ok(!html.includes('Salvar Configurações Globais'));
}
let selected='';const element=SimulationView({tasks:[],userId:'u',tab:'comments',onTabChange:tab=>selected=tab});
const children=React.Children.toArray(element.props.children) as React.ReactElement<any>[];
const tabs=children.find(child=>child.props.role==='tablist')!.props.children as React.ReactElement<any>[];
tabs[2].props.onClick();assert.equal(selected,'realtime');
(globalThis as any).document={getElementById:()=>({focus(){}})};
let prevented=false;tabs[2].props.onKeyDown({key:'Home',preventDefault(){prevented=true;}});assert.equal(selected,'comments');assert.ok(prevented);delete (globalThis as any).document;
assert.equal(resolvePresenceLocation({currentView:'simulation',settingsTab:'general',simulationTab:'comments'}),'comment_generator');
assert.equal(resolvePresenceLocation({currentView:'simulation',settingsTab:'general',simulationTab:'installments'}),'installment_maintenance');
assert.equal(resolvePresenceLocation({currentView:'simulation',settingsTab:'general',simulationTab:'realtime'}),'settings_rules');
assert.equal(resolvePresenceLocation({currentView:'simulation',settingsTab:'general',simulationTab:'realtime',editingTask:true}),'task_edit');
assert.equal(resolveSimulationTab('simulation','taxes'),'taxes');
assert.equal(resolvePresenceLocation({currentView:'simulation',settingsTab:'general',simulationTab:'taxes'}),'settings_rules');
const live=renderToStaticMarkup(<RealTimeSimulatorView/>);
for(const amount of ['53.500,00','10.700,00','42.800,00'])assert.ok(!live.includes(amount),`Não reintroduzir valores de demonstração: ${amount}`);
assert.match(live,/aria-label="Data da venda"/);
assert.ok(!live.includes('Identidade visual dos relatórios PDF'),'Simulador não expõe configurações administrativas');
const settings=renderToStaticMarkup(<RulesAndCalcConfigView/>);
assert.ok(settings.includes('Manual de Regras'));assert.ok(!settings.includes('Simulador em Tempo Real'));
// O painel movido continua usando os utilitários financeiros compartilhados.
const source=readFileSync('src/components/RealTimeSimulatorView.tsx','utf8');
assert.ok(source.includes('calculateDistratoTotals('));assert.ok(source.includes('calculateInstallmentsSchedule('));assert.ok(!source.includes('saveSharedProcess'));
console.log('Simulação: menu único, rotas legadas, quatro abas, estado montado, teclado, presença e cálculos preservados OK.');

delete (globalThis as any).localStorage;
