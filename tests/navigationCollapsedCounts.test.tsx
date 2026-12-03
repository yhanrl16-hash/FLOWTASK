import assert from 'node:assert/strict';
import {renderToStaticMarkup} from 'react-dom/server';
import React from 'react';
import {Sidebar} from '../src/components/Sidebar';
import {DEFAULT_NAV,normalizeNavigation} from '../src/utils/navigationStudio';
import {distinctNavigationCount,navigationGroupCount} from '../src/utils/navigationGroupCounts';
import type {ProcessTask,Stage,User} from '../src/types';
const a={id:'a'} as ProcessTask,b={id:'b'} as ProcessTask,c={id:'c'} as ProcessTask;
assert.equal(distinctNavigationCount([[a,b],[b,c],[a,c]]),3);
assert.equal(navigationGroupCount(['approvals','payments','archive'],{approvals:[a,b],payments:[b],archive:[c]}),3);
assert.equal(navigationGroupCount(['calendar'],{}),undefined);
assert.equal(navigationGroupCount(['all_tasks'],{all_tasks:[]}),0);
assert.deepEqual(normalizeNavigation({favorites:['appearance','navigation','stages','accounts','imports','all_tasks']}).favorites,['all_tasks']);
const user:User={id:'admin',name:'Teste',role:'Administrador',department:'Teste',email:'',avatar:''};
const stages:Stage[]=[{id:'review',name:'Em Conferência',order:1,color:'#000000',badgeBg:'',badgeText:''}];
const tasks=[{id:'a',currentStageId:'review',currentAssignee:'Teste',history:[],timers:[],approvals:[],pendings:[],comments:[],documents:[],auditLogs:[],currentStageStartedAt:'2026-12-01T12:00:00Z'} as unknown as ProcessTask];
const preferences={...DEFAULT_NAV,expanded:['admin'],autoExpand:false,hideZero:false};
const render=(ready:boolean,mode:'expanded'|'compact'='expanded')=>renderToStaticMarkup(<Sidebar currentView="dashboard" onSelectView={()=>{}} currentUser={user} tasks={tasks} now={new Date('2026-12-02T12:00:00Z')} stages={stages} preferences={{...preferences,sidebar:mode}} onSettingsSection={()=>{}} processDataReady={ready} clockReady={false}/>);
for(const mode of ['expanded','compact'] as const){
 const html=render(true,mode);
 assert.match(html,/aria-label="Gestão de processos · 1 processos únicos" aria-expanded="false"/);
 assert.match(html,/ft-nav-group-count/);
 assert.match(html,/aria-label="Configurações"/);
 assert.doesNotMatch(html,/aria-label="(?:Design Studio|Navigation Studio|Flow Designer|Identity Manager|Importação de dados)"/);
}
assert.doesNotMatch(render(false),/ft-nav-group-count/);
console.log('Menu: totais únicos em grupos recolhidos, modo compacto, dados confirmados e administração simplificada.');
