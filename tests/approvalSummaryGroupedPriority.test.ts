import assert from 'node:assert/strict';
import type {ProcessTask,Stage} from '../src/types';
import {
 formatApprovalProcessSummary,generateApprovalProcessesSummary,
} from '../src/utils/approvalProcessSummary';

const clock=new Date('2026-11-18T12:00:00');
const stages=[{id:'conferencia',name:'Em Conferência',order:1}] as Stage[];
const make=(id:string,changes:Partial<ProcessTask>={}):ProcessTask=>({
 id,category:'Distrato Unilateral',priority:'normal',
 currentStageId:'conferencia',
 clientId:'226139',clientName:'Claudio de Oliveira Silva',
 quadra:'01',lote:'01',loteamento:'Jardim dos Ipes (B1)',
 customFields:{'CAMINHO DO PROCESSO':'Z:\\COBRANÇA\\CANCELAMENTO UNILATERAL\\B1\\CLAUDIO'},
 comments:[],
 ...changes,
} as ProcessTask);
const normal1=make('n1',{paymentDate:'2026-11-28'});
const normal2=make('n2',{
 clientId:'227200',clientName:'Leidiane Ribeiro da Silva',
 quadra:'28',lote:'52',loteamento:'Carteira de Recebiveis - Jardim dos Ipes',
 customFields:{'CAMINHO DO PROCESSO':'Z:\\COBRANÇA\\CANCELAMENTO UNILATERAL\\B1\\LEIDIANE'},
 adminCancellationData:{refundFirstDueDate:'2026-11-29'} as ProcessTask['adminCancellationData'],
});
const high=make('high',{clientId:'high',paymentDate:'2026-11-24'});
const urgent=make('urgent',{clientId:'urgent',paymentDate:'2026-11-19'});
const low=make('low',{clientId:'low',paymentDate:'2026-12-30'});

// O mesmo par de exemplos deve ter UMA seção de prioridade, não um rótulo por item.
const pair=generateApprovalProcessesSummary([normal1,normal2],stages,clock);
assert.equal((pair.match(/PRIORIDADE NORMAL/g)||[]).length,1);
assert.match(pair,/PRIORIDADE NORMAL\n\n1\. PROCESSO DE DISTRATO UNILATERAL/);
assert.match(pair,/2\. PROCESSO DE DISTRATO UNILATERAL/);
assert.match(pair,/ID: 226139 - CLAUDIO DE OLIVEIRA SILVA - QD 01 - LT 01 - JARDIM DOS IPES \(B1\)/);
assert.match(pair,/ID: 227200 - LEIDIANE RIBEIRO DA SILVA - QD 28 - LT 52/);
assert.match(pair,/CAMINHO: Z:\\COBRANÇA\\CANCELAMENTO UNILATERAL\\B1\\CLAUDIO/);
assert.match(pair,/CAMINHO: Z:\\COBRANÇA\\CANCELAMENTO UNILATERAL\\B1\\LEIDIANE/);
assert.ok(!/1\. PROCESSO[^]*?PRIORIDADE NORMAL[^]*?2\. PROCESSO/.test(pair),
 'Não repetir prioridade entre os processos do mesmo grupo');
assert.equal((pair.match(/^\d+\. PROCESSO/gm)||[]).length,2);

// Agrupamento usa a prioridade efetiva do SLA: urgente > alta > normal > baixa.
const mixed=generateApprovalProcessesSummary(
 [normal1,low,normal2,urgent,high,normal2],stages,clock,
);
const headingLines=[...mixed.matchAll(/^PRIORIDADE (URGENTE|ALTA|NORMAL|BAIXA)$/gm)];
assert.deepEqual(headingLines.map(hit=>hit[1]),['URGENTE','ALTA','NORMAL','BAIXA']);
assert.equal((mixed.match(/PRIORIDADE NORMAL/g)||[]).length,1);
assert.deepEqual([...mixed.matchAll(/^(\d+)\. PROCESSO/gm)].map(hit=>Number(hit[1])),[1,2,3,4,5],
 'Numeração deve ser contínua inclusive quando a prioridade muda');
assert.ok(mixed.indexOf('ID: 226139')<mixed.indexOf('ID: 227200'),
 'Respeitar a ordem relativa dos processos com a mesma prioridade');
assert.equal((mixed.match(/LEIDIANE RIBEIRO/g)||[]).length,1,
 'ID repetido não deve duplicar processo');

// Override manual tem precedência sobre o prazo automático.
const overridden=make('manual',{
 priority:'urgente',paymentDate:'2026-11-19',priorityOverride:'baixa',
});
const manualSummary=generateApprovalProcessesSummary([overridden],stages,clock);
assert.match(manualSummary,/PRIORIDADE BAIXA/);
assert.doesNotMatch(manualSummary,/PRIORIDADE URGENTE/);

// Resumo individual de arquivo mantém compatibilidade com prioridade na ficha.
const oldFormat=formatApprovalProcessSummary(normal1);
assert.match(oldFormat,/PRIORIDADE NORMAL/);
assert.doesNotMatch(formatApprovalProcessSummary(normal1,false),/PRIORIDADE NORMAL/);
assert.equal(generateApprovalProcessesSummary([],stages,clock),'');
console.log('Resumo por prioridade: títulos únicos, numeração contínua, ordem, caminho, sem duplicidade e override OK.');
