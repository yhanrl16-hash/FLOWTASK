import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import type {ProcessTask,Stage} from '../src/types';
import {
 filterArchiveSummaryProcesses,formatArchiveProcessSummary,generateArchiveProcessesSummary,
} from '../src/utils/archiveProcessSummary';
import {generateApprovalProcessesSummary} from '../src/utils/approvalProcessSummary';

const stages=[
 {id:'review',name:'Em Conferência'},
 {id:'completed',name:'Finalizado',isFinal:true,sidebarGroup:'completed'},
 {id:'archive',name:'Recebido no Arquivo',sidebarGroup:'archive'},
 {id:'approval',name:'Aguardando Aprovação',isApprovalStage:true},
] as Stage[];
const base={
 id:'p1',processNumber:'FLOW-001',category:'Distrato Unilateral',priority:'alta',
 clientId:'12345',clientName:'Cliente Exemplo',quadra:'10',lote:'05',
 loteamento:'Jardim das Palmeiras',enterprise:'Jardim das Palmeiras',
 currentStageId:'review',currentAssignee:'Conferente',
 customFields:{'CAMINHO':'Z:\\ARQUIVO\\FLOW-001'},
 comments:[],remittances:[],adminCancellationData:{refundBaseAmount:0},pendings:[{id:'post-approval:collection-status-52',status:'concluida',completedAt:'2026-11-09T08:00:00Z'},{id:'post-approval:capys-responsible-comment',status:'concluida',completedAt:'2026-11-09T08:00:00Z',notes:'Destinatário CAPYS: Pessoa de teste'}],
} as unknown as ProcessTask;
const forwarded={...base,id:'forwarded',clientId:'6001',
 remittances:[{id:'r1',destination:'Arquivo Geral',sentAt:'2026-11-15T13:00:00.000Z',effectiveSentAt:'2026-11-15T12:00:00.000Z'}],
} as ProcessTask;
const archived={...base,id:'archived',clientName:'Outro Cliente',isArchived:true,
 archiveDestination:'Arquivo Geral',currentStageId:'completed',remittances:[{id:'r3',destination:'Arquivo Geral',sentAt:'2026-11-16T13:00:00Z',effectiveSentAt:'2026-11-16T12:00:00.000Z'}],
} as ProcessTask;
const inArchiveStage={...base,id:'in-archive-stage',currentStageId:'archive'} as ProcessTask;
const onlyCompleted={...base,id:'completed-only',currentStageId:'completed'} as ProcessTask;
const other={...base,id:'other',currentStageId:'approval'} as ProcessTask;
const forwardedCombined={...base,id:'combined',remittances:[
 {id:'r2',destination:'Arquivo & Financeiro',sentAt:'2026-11-16T13:00:00.000Z',effectiveSentAt:'2026-11-16T12:00:00.000Z'},
]} as ProcessTask;
const candidates=[forwarded,archived,inArchiveStage,onlyCompleted,other,forwardedCombined];
assert.deepEqual(
 filterArchiveSummaryProcesses(candidates,stages).map(item=>item.id),
 ['forwarded','archived','combined'],
 'Somente quem está no Arquivo ou foi remetido é elegível; finalizar não equivale a enviar',
);
assert.equal(filterArchiveSummaryProcesses([forwarded,forwarded,archived],stages).length,2,'Não duplicar por ID');
const generated=generateArchiveProcessesSummary(candidates,stages);
assert.match(generated,/^RESUMO DOS PROCESSOS ENCAMINHADOS PARA O ARQUIVO\n\n/);
assert.equal((generated.match(/^ID: /gm)||[]).length,3);
assert.equal((generated.match(/^CAMINHO: /gm)||[]).length,3);
assert.equal(formatArchiveProcessSummary(forwarded,stages),'ID: 6001 - CLIENTE EXEMPLO - QD 10 LT 05 - JARDIM DAS PALMEIRAS\n\nCAMINHO: Z:\\ARQUIVO\\FLOW-001');
assert.doesNotMatch(generated,/PROCESSO DE DISTRATO|PRIORIDADE|SITUAÇÃO NO ARQUIVO/);
const originalPath='"Z:\\Arquivo\\Documento Exemplo.pdf"';
assert.equal(formatArchiveProcessSummary({...base,customFields:{CAMINHO:originalPath}},stages),'ID: 12345 - CLIENTE EXEMPLO - QD 10 LT 05 - JARDIM DAS PALMEIRAS\n\nCAMINHO: '+originalPath,'Preserva maiúsculas, minúsculas e aspas do caminho original');
assert.match(formatArchiveProcessSummary({...base,clientId:''},stages),/^CLIENTE EXEMPLO/);
assert.ok(!generated.includes('PROCESSO APENAS FINALIZADO'));
assert.equal((generated.match(/\.{72}/g)||[]).length,2,'Mesma separação textual entre processos da Aprovação');
assert.ok(!generated.includes('R$'),'Não inferir valores financeiros');
assert.equal(generateArchiveProcessesSummary([other,onlyCompleted],stages),'','Não construir resumo fictício de processos não encaminhados');
assert.equal(generateArchiveProcessesSummary([],stages),'');
assert.equal(formatArchiveProcessSummary({...inArchiveStage,customFields:{},customFieldLabels:{},comments:[]} as ProcessTask,stages)
 .includes('CAMINHO: NÃO CADASTRADO'),true,'Caminho não informado não deve ser inventado');
const approval=generateApprovalProcessesSummary([other]);
assert.match(approval,/RESUMO DOS PROCESSOS AGUARDANDO APROVAÇÃO/);
assert.doesNotMatch(approval,/SITUAÇÃO NO ARQUIVO/,'Resumo da Aprovação permanece independente');

const view=readFileSync('src/components/ProcessListView.tsx','utf8');
const app=readFileSync('src/App.tsx','utf8');
assert.match(app,/currentView === 'archive'[\s\S]*?<ProcessListView[\s\S]*?enableArchiveSummary[\s\S]*?enableArchiveReport/);
assert.equal((app.match(/enableArchiveSummary/g)||[]).length,1,'Resumo do Arquivo aparece somente na aba correspondente');
assert.match(view,/enableApprovalSummary\|\|enableArchiveSummary/,'Usa o mesmo painel do resumo da Aprovação');
assert.match(view,/Resumo dos Processos Encaminhados para o Arquivo/);
assert.match(view,/generateArchiveProcessesSummary\(rows,stages\)/);
assert.match(view,/filterArchiveSummaryProcesses\(filteredTasks,stages\)/,'Respeita filtros visíveis');
assert.match(view,/filterArchiveSummaryProcesses\(visibleSelection,stages\)/,'Respeita processos selecionados');
assert.match(view,/generateTextSummary\(summaryAll\)/,'Gerar resumo de todos sem filtrar apenas a seleção');
assert.match(view,/generateTextSummary\(summarySelected\)/,'Gerar resumo dos selecionados');
assert.match(view,/setApprovalSummaryText\(e.target.value\)/,'Conteúdo permanece editável antes de copiar');
assert.match(view,/navigator\.clipboard\.writeText\(approvalSummaryText\)/,'Botão copiar envia exatamente o texto editado');
assert.match(view,/ft-archive-summary-text/,'Campo possui identificador próprio na aba Arquivo');
console.log('Resumo textual do Arquivo: encaminhamentos, arquivados, etapas, seleção, filtros, edição e cópia OK.');
