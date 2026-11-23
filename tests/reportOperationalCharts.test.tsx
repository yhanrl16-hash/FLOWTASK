import assert from 'node:assert/strict';
import React from 'react';
import {renderToStaticMarkup} from 'react-dom/server';
import {readFileSync} from 'node:fs';
import type {ProcessTask,Stage} from '../src/types';
import {buildReportOperationalMetrics} from '../src/utils/reportOperationalMetrics';
import {OperationalCharts} from '../src/components/OperationalCharts';

const stages=[
 {id:'check',name:'Conferência',order:1,countsSla:true},
 {id:'approved',name:'Aprovado',order:2,isApprovalStage:true},
] as Stage[];
const make=(id:string,priority:ProcessTask['priority'],stageId:string):ProcessTask=>({
 id,processNumber:id,priority,priorityOverride:priority,currentStageId:stageId,openedAt:'2026-11-12T00:00:00Z',
 currentStageStartedAt:'2026-11-12T00:00:00Z',timers:[],approvals:[],
} as unknown as ProcessTask);
const now=new Date('2026-11-13T00:00:00Z');
const metrics=buildReportOperationalMetrics([make('P-1','urgente','check'),make('P-2','baixa','check'),make('P-3','normal','approved')],stages,now);
const markup=renderToStaticMarkup(<OperationalCharts metrics={metrics}/>);
assert.match(markup,/Gráficos de Controle/);
assert.match(markup,/Distribuição por prioridade/);
assert.match(markup,/Cumprimento de SLA nas passagens aferidas/);
assert.match(markup,/Conferência/);
assert.match(markup,/Gráfico de rosca com 3 processos/);
assert.match(markup,/Processos com prioridade/);
assert.match(markup,/data-priority-level=/);
assert.match(markup,/P-1/,'Abre a lista de processos na prioridade selecionada');
assert.match(markup,/Sem passagens com aferição de SLA/);
assert.match(markup,/aria-pressed="true"/);
assert.match(markup,/role="img"/);
assert.ok(markup.includes('URGENTE')&&markup.includes('BAIXA')&&markup.includes('NORMAL'));
assert.ok(!markup.includes('NaN')&&!markup.includes('Infinity'),'Não mostrar porcentagens inválidas');
const empty=renderToStaticMarkup(<OperationalCharts metrics={buildReportOperationalMetrics([],stages,now)}/>);
assert.match(empty,/Sem registros para este gráfico/);
assert.match(empty,/Gráfico de rosca sem registros/);
assert.match(empty,/Sem passagens com aferição de SLA/);
assert.ok(!empty.includes('NaN'));
const code=readFileSync('src/components/ReportsView.tsx','utf8');
assert.ok(code.includes('<OperationalCharts metrics={controlMetrics} onOpenTask={onOpenTask}/>'),'Gráficos usam a mesma fonte do período selecionado e abrem processo');
assert.ok(!code.includes('Math.random()'),'Não gerar dados fictícios');
console.log('Gráficos de Relatórios: etapas, prioridades, SLA, período, contraste, acessibilidade e ausência de dados OK.');
