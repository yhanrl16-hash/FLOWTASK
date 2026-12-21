import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {formatApprovalProcessSummary,generateApprovalProcessesSummary,registeredProcessFolder} from '../src/utils/approvalProcessSummary';
import type {ProcessTask} from '../src/types';

const base={
 id:'p1',currentStageId:'stage-5',category:'Distrato Bilateral',priority:'baixa',clientId:'218040',
 clientName:'Dayane Lima Alves',quadra:'06',lote:'02',
 loteamento:'Jardim dos Ipes (B1)',enterprise:'',customFields:{
  'Caminho da pasta':'Z:\\COBRANÇA\\5.7 CELULA DE DISTRATO\\CANCELAMENTO BILATERAL\\B1\\2026\\DAYANE LIMA ALVES',
 },
} as unknown as ProcessTask;
const expected=['PROCESSO DE DISTRATO BILATERAL','PRIORIDADE BAIXA',
 'ID: 218040 - DAYANE LIMA ALVES - QD 06 - LT 02 - JARDIM DOS IPES (B1)',
 '', 'CAMINHO: Z:\\COBRANÇA\\5.7 CELULA DE DISTRATO\\CANCELAMENTO BILATERAL\\B1\\2026\\DAYANE LIMA ALVES'].join('\n');
assert.equal(formatApprovalProcessSummary(base),expected);
assert.equal(registeredProcessFolder(base),base.customFields?.['Caminho da pasta']);
assert.equal(formatApprovalProcessSummary({...base,customFields:{}}).split('CAMINHO: ')[1],'NÃO CADASTRADO',
 'Nunca inventar a pasta do processo');
const second={...base,id:'p2',category:'Distrato Unilateral',priority:'alta',
 clientId:'',clientName:'Maria Souza',customFields:{},loteamento:'',enterprise:'Outra obra'} as ProcessTask;
const groupedBase={...base,priorityOverride:'alta'} as ProcessTask;
const groupedSecond={...second,priorityOverride:'alta'} as ProcessTask;
const consolidated=generateApprovalProcessesSummary([groupedBase,groupedSecond,groupedBase]);
assert.ok(consolidated.startsWith('RESUMO DOS PROCESSOS AGUARDANDO APROVAÇÃO\n\n'), 'O título aparece uma só vez antes dos processos');
assert.equal(consolidated.split('RESUMO DOS PROCESSOS AGUARDANDO APROVAÇÃO').length-1,1,'Não repetir o título para cada processo');
assert.equal(consolidated.split('PROCESSO DE ').length-1,2,'Um bloco por processo, não por aba/remessa');
assert.ok(consolidated.includes('🟠 PRIORIDADE ALTA - PROCESSO DE DISTRATO BILATERAL\n\n1. ID:'),'O primeiro processo deve ser numerado');
assert.ok(consolidated.includes('\n\n'+'.'.repeat(72)+'\n\n🟠 PRIORIDADE ALTA - PROCESSO DE DISTRATO UNILATERAL\n\n2. ID NÃO INFORMADO'),'O segundo processo deve ser numerado após o separador');
assert.doesNotMatch(consolidated,/3\. ID/,'Deduplicação deve ocorrer antes da numeração');
assert.ok(consolidated.includes('PRIORIDADE ALTA'));
assert.ok(consolidated.includes('ID NÃO INFORMADO'));
assert.ok(!consolidated.includes('R$'),'Não mostrar valores');
assert.doesNotMatch(consolidated,/CAMINHO:/,'Resumo de encaminhamento não inclui caminhos');
assert.equal(generateApprovalProcessesSummary([]),'');
const app=readFileSync('src/App.tsx','utf8');
const list=readFileSync('src/components/ProcessListView.tsx','utf8');
assert.match(app,/enableApprovalSummary=\{approvalTab===\x27pending\x27\}/,
 'Resumo deve aparecer na aba oficial de aprovação');
assert.match(app,/tasks=\{buckets\[approvalTab\]\}/,
 'Reutilizar a mesma fonte canônica do filtro de navegação');
assert.ok(list.includes('const summaryAll=enableArchiveSummary?filterArchiveSummaryProcesses(tasks,stages):enableApprovalSummary?tasks.filter(approvalSummaryEligible):tasks;')&&
 list.includes('generateTextSummary(summaryAll)')&&list.includes(':generateApprovalProcessesSummary(rows,stages,now)'),
 'Gerar resumo de todos os processos com data e hora pendentes, sem limitar aos filtros visuais');
assert.ok(list.includes('Copiar resumo completo'));
assert.ok(list.includes('onChange={e=>setApprovalSummaryText(e.target.value)}'),
 'Permitir ajustes de texto sem alterar dados do processo');
console.log('Resumo de aprovação: múltiplos processos, caminho real, ausência, prioridade, identidade, cópia e fonte única OK.');
