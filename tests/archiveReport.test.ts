import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createArchiveReportPdf,archiveReportRows,exportArchiveReportPdf} from '../src/utils/archiveReport';
import {getExportFile,clearExportFile} from '../src/utils/exportDownload';
import type {ProcessTask,Stage} from '../src/types';

const stages=[
 {id:'stage-approved',name:'Processo Aprovado'},
 {id:'stage-archive',name:'Arquivo'},
] as Stage[];
const archived={
 id:'archive-1',processNumber:'PROC-2026-0061',clientName:'Pessoa arquivada',
 category:'Distrato Bilateral',enterprise:'Jardim Azul',quadra:'10',lote:'05',
 currentStageId:'stage-archive',isArchived:true,
 archivedAt:'2026-11-05T10:00:00.000Z',currentAssignee:'Operador A',
 clientDoc:'000.000.000-00',
} as ProcessTask;
const routed={
 id:'archive-2',processNumber:'PROC-2026-0062',clientName:'Pessoa encaminhada',
 category:'Acordo Jurídico',enterprise:'Setor Sul',quadra:'3',lote:'12',
 currentStageId:'stage-approved',isArchived:false,currentAssignee:'Operador B',
 remittances:[{destination:'Arquivo Geral',sentAt:'2026-11-06T10:00:00.000Z'}],
} as ProcessTask;
const prerequisites={customFields:{CAMINHO:'Z:/teste.pdf'},comments:[],pendings:[{id:'post-approval:collection-status-52',status:'concluida',completedAt:'2026-11-05T10:00:00Z'},{id:'post-approval:capys-responsible-comment',status:'concluida',completedAt:'2026-11-05T10:00:00Z',notes:'Destinatário CAPYS: Teste'}]};
Object.assign(archived,prerequisites);
Object.assign(routed,prerequisites);
const rows=archiveReportRows([archived,routed],stages);
assert.equal(rows.length,2);
assert.equal(rows[0].taskId,'PROC-2026-0061');assert.ok(!('assignee' in rows[0]));
assert.equal(rows[0].archiveStatus,'Arquivado');
assert.equal(rows[0].archiveDate,'05/11/2026');
assert.equal(rows[0].unit,'Jardim Azul - QD 10 LT 05');
assert.equal(rows[1].archiveStatus,'Encaminhado ao Arquivo');
assert.equal(rows[1].stage,'Processo Aprovado');
assert.equal(rows[1].archiveDate,'06/11/2026');
assert.equal(archiveReportRows([{...routed,remittances:[{...routed.remittances![0],effectiveSentDate:'2026-11-03'}]}],stages)[0].archiveDate,'03/11/2026');
assert.equal(archiveReportRows([{...archived,archiveEffectiveDate:'2026-11-02'}],stages)[0].archiveDate,'02/11/2026');
const transitioned={...routed,remittances:[],currentStageId:'stage-archive',currentStageStartedAt:'2026-11-06T10:00:00Z',history:[{id:'h',timestamp:'2026-11-06T10:00:00Z',user:'Operador',previousStageName:'Processo Aprovado',newStageName:'Arquivo',archiveEffectiveDate:'2026-11-01'}]};
assert.equal(archiveReportRows([transitioned],stages)[0].archiveDate,'01/11/2026');
assert.deepEqual(rows.map(r=>r.number),[1,2]);
const issued=new Date('2026-11-10T01:30:00Z');
assert.deepEqual(archiveReportRows([archived,routed],stages,issued).map(r=>r.archiveDate),['09/11/2026','09/11/2026']);
assert.equal(archiveReportRows([archived],stages)[0].archiveDate,'05/11/2026','A emissão não modifica a data histórica');
assert.ok(!JSON.stringify(rows).includes(archived.clientDoc),'CPF não faz parte do relatório gerencial do Arquivo');

const doc=createArchiveReportPdf([archived,routed],stages,'filtered',new Date('2026-11-06T12:00:00.000Z'),{name:'YHAN R. LOPES',jobTitle:'ASSISTENTE ADMINISTRATIVO III'});
const data=doc.output();
assert.equal(data.slice(0,5),'%PDF-');
assert.ok(data.length>1000);
assert.ok(data.includes('PROC-2026-0061')||data.includes('PROC-2026-'),'Identificador da tarefa no relatório');
assert.ok(doc.internal.pageSize.getWidth()<doc.internal.pageSize.getHeight(),'Retrato A4');
assert.ok(data.includes('YHAN R. LOPES'));assert.ok(data.includes('ASSISTENTE ADMINISTRATIVO III'));assert.ok(data.includes('DATA DE RECEBIMENTO: 06/11/2026'));assert.ok(!data.includes('Operador A')&&!data.includes('Operador B'));
assert.ok(!/FLOWTASK|DistratoFlow/i.test(data));
assert.ok(!data.includes('/Subtype /Image'),'Relatório do Arquivo não contém imagem de logomarca');
assert.equal(archiveReportRows([{...routed,remittances:[],currentStageId:'stage-archive'}],stages).length,0);
assert.throws(()=>createArchiveReportPdf([],stages),/Não há processos/);
const many=Array.from({length:100},(_,i)=>({...archived,id:'archive-'+i,processNumber:'PROC-2026-'+String(i).padStart(4,'0')}));
const multipage=createArchiveReportPdf(many,stages);
assert.ok(multipage.getNumberOfPages()>1,'Relatório com muitos processos deve paginar');

const calls:{href:string;download:string}[]=[];
(globalThis as any).document={body:{appendChild:()=>{}},createElement:()=>({
 href:'',download:'',rel:'',click(){calls.push({href:this.href,download:this.download});},remove(){}
})};
exportArchiveReportPdf([archived],stages,'selected');
assert.match(getExportFile()?.name||'',/Relatorio_Arquivo_Selecionados_\d{4}-\d{2}-\d{2}\.pdf/);
assert.equal(getExportFile()?.type,'application/pdf');
assert.equal(calls.length,1);
assert.equal((await fetch(getExportFile()!.url).then(r=>r.blob())).type,'application/pdf');
clearExportFile();

const archivePanel=readFileSync('src/components/ProcessListView.tsx','utf8');
const app=readFileSync('src/App.tsx','utf8');
assert.ok(app.includes("enableArchiveSummary={archiveTab==='sent'}")&&app.includes("enableArchiveReport={archiveTab==='sent'}"));
assert.equal((app.match(/enableArchiveReport/g)||[]).length,1,'A opção consolidada é exclusiva da aba Arquivo');
assert.ok(archivePanel.includes("scope==='selected'?visibleSelection:filteredTasks"),'Respeitar filtros e seleções visíveis');
assert.ok(archivePanel.includes('Gerar relatório do Arquivo (PDF)'));
assert.ok(archivePanel.includes('Relatório dos selecionados'));
assert.ok(archivePanel.includes('const canSelect=Boolean(onForwardProcesses||onBulkStageAdvance||enableArchiveReport||enableApprovalSummary||enableArchiveSummary||onBulkApprovalDecision)'),'Resumo textual do Arquivo também habilita seleção na tabela e no Kanban');
assert.ok(archivePanel.includes("disabled={filteredTasks.length===0}"));
assert.ok(archivePanel.includes("disabled={visibleSelection.length===0}"));
console.log('Relatório consolidado do Arquivo: PDF válido, filtros e seleção, estados distintos, datas, privacidade e paginação OK.');
