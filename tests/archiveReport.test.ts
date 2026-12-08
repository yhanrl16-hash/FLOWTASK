import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {buildAssigneeDirectory,participantAssigneeId} from '../src/utils/processAssigneeRouting';
import {createArchiveReportPdf,archiveReportRows,exportArchiveReportPdf,groupArchiveReportRows,archiveReportIdentifier,archiveReportLoteamento,archiveReportFontSize,resolveArchiveReportSignatures} from '../src/utils/archiveReport';
import {getExportFile,clearExportFile} from '../src/utils/exportDownload';
import type {ProcessTask,Stage} from '../src/types';

const stages=[
 {id:'stage-approved',name:'Processo Aprovado'},
 {id:'stage-archive',name:'Arquivo'},
] as Stage[];
const archived={
 id:'archive-1',processNumber:'PROC-2026-0061',clientName:'Pessoa arquivada',
 category:'Distrato Bilateral',enterprise:'A5',loteamento:'Jardim Azul',clientId:'12345',quadra:'10',lote:'05',archiveMedium:'fisico',
 currentStageId:'stage-archive',isArchived:true,
 archivedAt:'2026-11-05T10:00:00.000Z',remittances:[{destination:'Arquivo Geral',sentAt:'2026-11-05T10:00:00Z',effectiveSentAt:'2026-11-05T09:00:00.000Z'}],currentAssignee:'Operador A',
 clientDoc:'000.000.000-00',
} as ProcessTask;
const routed={
 id:'archive-2',processNumber:'PROC-2026-0062',clientName:'Pessoa encaminhada',
 category:'Acordo Jurídico',enterprise:'B1E02',loteamento:'Setor Sul',clientId:'67890',quadra:'3',lote:'12',archiveMedium:'digital',
 currentStageId:'stage-approved',isArchived:false,currentAssignee:'Operador B',
 remittances:[{destination:'Arquivo Geral',sentAt:'2026-11-06T10:00:00.000Z',effectiveSentAt:'2026-11-06T09:00:00.000Z'}],
} as ProcessTask;
const prerequisites={customFields:{CAMINHO:'Z:/teste.pdf'},comments:[],pendings:[{id:'post-approval:collection-status-52',status:'concluida',completedAt:'2026-11-05T10:00:00Z'},{id:'post-approval:capys-responsible-comment',status:'concluida',completedAt:'2026-11-05T10:00:00Z',notes:'Destinatário CAPYS: Teste'}]};
Object.assign(archived,{...prerequisites,customFields:{...prerequisites.customFields,Venda:'004321'}});
Object.assign(routed,prerequisites);
const rows=archiveReportRows([archived,routed],stages);
assert.equal(rows.length,2);
assert.equal(rows[0].taskId,'PROC-2026-0061');assert.ok(!('assignee' in rows[0]));
assert.equal(rows[0].archiveStatus,'Arquivado');
assert.equal(rows[0].archiveDate,'05/11/2026, 06:00:00');
assert.equal(rows[0].unit,'A5 - QD 10 LT 05');
assert.equal(rows[0].clientId,'12345');
assert.equal(rows[0].saleNumber,'004321');
assert.equal(rows[0].clientName,'PESSOA ARQUIVADA');
assert.equal(rows[0].identifier,'QD 10 LT 05');
assert.equal(rows[0].loteamento,'JARDIM AZUL (A5)');
assert.equal(rows[0].folderPath,'');
assert.equal(rows[1].clientId,'67890');
assert.equal(rows[1].saleNumber,'');
assert.equal(rows[1].identifier,'QD 3 LT 12');
assert.equal(rows[1].loteamento,'SETOR SUL (B1E02)');
assert.equal(rows[1].folderPath,'Z:/teste.pdf');
assert.equal(archiveReportLoteamento({...archived,enterprise:'Jardim Azul'}),'JARDIM AZUL');
assert.equal(archiveReportLoteamento({...archived,loteamento:'CAMPO BELLO (ICONE) (ICONE)',enterprise:'ICONE'}),'CAMPO BELLO (ICONE)');
assert.equal(archiveReportIdentifier({...archived,quadra:'01',lote:'61'}),'QD 01 LT 61');
assert.equal(rows[1].archiveStatus,'Encaminhado ao Arquivo');
assert.equal(rows[1].stage,'Processo Aprovado');
assert.equal(rows[1].archiveDate,'06/11/2026, 06:00:00');
assert.equal(archiveReportRows([{...routed,remittances:[{...routed.remittances![0],effectiveSentDate:'2026-11-03'}]}],stages)[0].archiveDate,'06/11/2026, 06:00:00');
assert.equal(archiveReportRows([{...archived,archiveEffectiveDate:'2026-11-02'}],stages)[0].archiveDate,'05/11/2026, 06:00:00');
const transitioned={...routed,remittances:[],currentStageId:'stage-archive',currentStageStartedAt:'2026-11-06T10:00:00Z',history:[{id:'h',timestamp:'2026-11-06T10:00:00Z',user:'Operador',previousStageName:'Processo Aprovado',newStageName:'Arquivo',archiveEffectiveDate:'2026-11-01'}]};
assert.equal(archiveReportRows([transitioned],stages).length,0);
assert.deepEqual(rows.map(r=>r.number),[1,2]);
const unspecified={...archived,id:'unknown',archiveMedium:undefined};
const mixed=groupArchiveReportRows(archiveReportRows([routed,unspecified,archived],stages));
assert.deepEqual(mixed.map(g=>g.medium),['Físico','Digital','Não informado']);
assert.deepEqual(mixed.flatMap(g=>g.rows.map(row=>row.number)),[1,2,3]);
assert.equal(mixed[2].rows[0].folderPath,'');
const missingPath=archiveReportRows([{...routed,customFields:{CAMINHO:' '},comments:[]}],stages);
// O requisito de caminho pode excluir o processo da consulta; o modelo nunca inventa um endereço.
assert.ok(!missingPath.length||missingPath[0].folderPath==='');
assert.ok(!JSON.stringify(rows).includes(archived.clientDoc),'CPF não faz parte do relatório gerencial do Arquivo');

const doc=createArchiveReportPdf([archived,routed],stages,'filtered',new Date('2026-11-06T12:00:00.000Z'),{name:'YHAN R. LOPES',jobTitle:'ASSISTENTE ADMINISTRATIVO III'});
const data=doc.output();
assert.equal(data.slice(0,5),'%PDF-');
assert.ok(data.length>1000);
assert.ok(!data.includes('(12345)')&&!data.includes('(67890)'),'ID cadastral omitido do PDF');
for(const header of ['VENDA','TITULAR','IDENTIFICADOR','LOTEAMENTO','TIPO DE PROCESSO'])assert.ok(data.includes(header),'Cabeçalho: '+header);
assert.ok(!data.includes('ID: 12345'),'Não concatenar ID ao titular');
assert.ok(data.includes('(004321)'),'Número da venda em coluna independente, preservando zeros');
assert.ok(data.includes('Não informado'),'Ausência de venda sinalizada sem inventar número');
assert.ok(data.includes('PROCESSOS DIGITAIS')&&data.includes('CAMINHO: Z:/teste.pdf'));
assert.ok(!data.includes('PROC-2026-0061'),'Não exibir ID interno como coluna');
assert.ok(doc.internal.pageSize.getWidth()<doc.internal.pageSize.getHeight(),'Retrato A4');
assert.ok(data.includes('YHAN R. LOPES'));assert.ok(data.includes('ASSISTENTE ADMINISTRATIVO III'));assert.ok(data.includes('DATA DE RECEBIMENTO:')&&data.includes('conforme data/hora'));assert.ok(!data.includes('Operador A')&&!data.includes('Operador B'));
assert.ok(data.includes('FIX URBANISMO')&&data.includes('Flowtask'));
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
assert.ok(archivePanel.includes('const canSelect=Boolean(onForwardProcesses||onBulkStageAdvance||enableArchiveReport||enableApprovalSummary||enableArchiveSummary||onBulkApprovalDecision||archiveOnlyRemittance)'),'Resumo textual do Arquivo também habilita seleção na tabela e no Kanban');
assert.ok(archivePanel.includes("disabled={filteredTasks.length===0}"));
assert.ok(archivePanel.includes("disabled={visibleSelection.length===0}"));
console.log('Relatório consolidado do Arquivo: PDF válido, filtros e seleção, estados distintos, datas, privacidade e paginação OK.');

const pending={...routed,customFields:{...routed.customFields,Venda:'005678'},id:'pending-guide',currentStageId:'stage-archive',remittances:[],clientName:'Pessoa pendente'};
const pendingRows=archiveReportRows([pending,archived],stages,true);
assert.equal(pendingRows.length,1);
assert.equal(pendingRows[0].archiveStatus,'Pendente de envio');
assert.equal(pendingRows[0].archiveDate,'');
const guide=createArchiveReportPdf([pending,archived],stages,'selected',new Date('2026-12-03T12:00:00Z'),{name:'Operador',jobTitle:'Assistente'},true).output();
assert.ok(guide.includes('RELATÓRIO DE PROCESSOS PENDENTES DE ENVIO AO ARQUIVO'));
for(const removed of ['Emissão:','Abrangência:','Pendentes de envio |','Entrega não confirmada','Nomes indicados para assinatura']){
 assert.ok(!guide.includes(removed),'Cabeçalho de pendentes não deve conter metadados antigos: '+removed);
}
assert.ok(data.includes('Abrangência:'),'Relatório de enviados mantém abrangência');
assert.ok(guide.includes('PESSOA PENDENTE'));
assert.equal(pendingRows[0].saleNumber,'005678');
assert.ok(guide.includes('(005678)')&&guide.includes('VENDA'));
assert.ok(!guide.includes('PESSOA ARQUIVADA'));
assert.ok(guide.includes('DATA DE RECEBIMENTO:'));
assert.equal(pending.remittances.length,0);
assert.ok(archivePanel.includes('Gerar relatório de pendentes (PDF)'));
assert.ok(archivePanel.includes('Relatório dos selecionados'));
const pendingControls=archivePanel.indexOf('aria-label="Relatório de processos pendentes de envio"');
assert.ok(pendingControls>=0,'Controles de pendentes continuam disponíveis');
assert.ok(archivePanel.includes('archiveOnlyRemittance&&pendingReportControls'));
assert.ok(archivePanel.includes('{pendingReportControls}<div className="mt-2 flex flex-wrap items-center gap-2">{viewModeControls}</div>'));
assert.ok(archivePanel.includes('const archiveCompact=archiveOnlyRemittance&&archivePreview!==undefined;'));
const archiveSidebar=archivePanel.slice(archivePanel.indexOf('aria-label="Resumo do processo e menus do Arquivo"'));
assert.ok(archiveSidebar.indexOf('{archivePreview}')<archiveSidebar.indexOf('{archiveActions}'));
assert.ok(archiveSidebar.indexOf('{archiveActions}')<archiveSidebar.indexOf('{archivePendingReport}'));
assert.ok(archiveSidebar.includes('Filtros e ordenação'));
assert.ok(app.includes("archivePreview={archiveTab==='pending'?archiveProcessPreview:undefined}"));
assert.ok(archivePanel.includes("generatePendingArchiveGuide('filtered')")&&archivePanel.includes("generatePendingArchiveGuide('selected')"));
assert.ok(archivePanel.includes('exportPendingArchiveGuidePdf(candidates,stages,scope'));

// Os responsáveis vêm da matriz do Identity Manager, não de nomes digitados.
const responsibleUsers=[{id:'sender',name:'ENTREGADOR TESTE',jobTitle:'ANALISTA TESTE',active:true},{id:'receiver',name:'RECEBEDOR TESTE',jobTitle:'ARQUIVISTA TESTE',active:true}];
const issuer={name:'EMISSOR TESTE',jobTitle:'ASSISTENTE TESTE'};
const assignments={byFunction:{[archived.category]:{entrega:'sender',arquivo:'receiver'}}};
const designated=resolveArchiveReportSignatures([archived],assignments,responsibleUsers,issuer);
assert.equal(designated.sender?.name,'ENTREGADOR TESTE');
assert.equal(designated.receiver?.jobTitle,'ARQUIVISTA TESTE');
const designatedPdf=createArchiveReportPdf([archived],stages,'filtered',new Date('2026-12-03T12:00:00Z'),designated.sender,false,designated.receiver).output();
assert.ok(designatedPdf.includes('ENTREGADOR TESTE')&&designatedPdf.includes('RECEBEDOR TESTE')&&designatedPdf.includes('ARQUIVISTA TESTE'));
assert.equal(resolveArchiveReportSignatures([archived],{},responsibleUsers,issuer).sender,issuer);
assert.equal(resolveArchiveReportSignatures([archived],assignments,responsibleUsers.map(u=>({...u,active:false})),issuer).receiver,undefined);
assert.equal(resolveArchiveReportSignatures([archived],undefined,responsibleUsers,issuer).receiver,undefined);

const mixedSignatures=resolveArchiveReportSignatures([archived,routed],assignments,responsibleUsers,issuer);
assert.equal(mixedSignatures.receiver,undefined);
assert.equal(mixedSignatures.sender,undefined);
assert.match(mixedSignatures.warning||'',/distintos/);

const externalParticipant={id:'external-archive',name:'RECEBEDOR SEM LOGIN',department:'Arquivo',jobTitle:'ARQUIVISTA EXTERNO',active:true,linkedUserId:'',functions:[],createdAt:'2026-12-04',createdBy:'admin',updatedAt:'2026-12-04'};
const externalDirectory=buildAssigneeDirectory([], [externalParticipant]);
const externalSignatures=resolveArchiveReportSignatures([archived],{byFunction:{[archived.category]:{arquivo:participantAssigneeId(externalParticipant.id)}}},externalDirectory,issuer);
assert.equal(externalSignatures.receiver?.name,'RECEBEDOR SEM LOGIN');
assert.equal(externalSignatures.receiver?.jobTitle,'ARQUIVISTA EXTERNO');
assert.ok(createArchiveReportPdf([archived],stages,'filtered',new Date('2026-12-04T18:00:00Z'),externalSignatures.sender,false,externalSignatures.receiver).output().includes('ARQUIVISTA EXTERNO'));

assert.equal(archiveReportFontSize(20,30,8),8);
assert.equal(archiveReportFontSize(40,35,8),7);
assert.equal(archiveReportFontSize(100,30,8),6);
assert.ok(!guide.includes('(67890)'),'Guia de pendentes também omite o ID');

const withoutTitle=resolveArchiveReportSignatures([archived],{byFunction:{[archived.category]:{arquivo:participantAssigneeId(externalParticipant.id)}}},buildAssigneeDirectory([],[{...externalParticipant,jobTitle:''}]),issuer);
assert.match(withoutTitle.warning||'',/Cargo não cadastrado/);
const updatedParticipant={...externalParticipant,jobTitle:'ARQUIVISTA ATUALIZADO'};
const latestSignatures=resolveArchiveReportSignatures([archived],{byFunction:{[archived.category]:{arquivo:participantAssigneeId(externalParticipant.id)}}},buildAssigneeDirectory([],[updatedParticipant]),issuer);
assert.ok(createArchiveReportPdf([archived],stages,'filtered',new Date(),latestSignatures.sender,false,latestSignatures.receiver).output().includes('ARQUIVISTA ATUALIZADO'));
const liveIdentitySource=readFileSync('src/services/archiveReportIdentity.ts','utf8');
assert.ok(liveIdentitySource.includes('getDocFromServer'));
assert.ok(liveIdentitySource.includes('readProcessAssigneeRulesFromServer()'));
assert.ok(liveIdentitySource.includes('participantIds.map(readWorkflowParticipantFromServer)'));
assert.ok(readFileSync('src/services/workflowParticipants.ts','utf8').includes('getDocFromServer(doc(participants,id))'));
const pendingExternalSignatures=resolveArchiveReportSignatures([pending],{byFunction:{[pending.category]:{arquivo:participantAssigneeId(externalParticipant.id)}}},externalDirectory,issuer);
const pendingExternalPdf=createArchiveReportPdf([pending],stages,'selected',new Date(),pendingExternalSignatures.sender,true,pendingExternalSignatures.receiver).output();
assert.ok(pendingExternalPdf.includes('RECEBEDOR SEM LOGIN')&&pendingExternalPdf.includes('ARQUIVISTA EXTERNO'));
assert.ok(archivePanel.includes('await reportSignatures(candidates)'));

const archivePdfSource=readFileSync('src/utils/archiveReport.ts','utf8');
// As duas identificações devem ficar abaixo da linha e na mesma altura.
assert.ok(archivePdfSource.includes('const signatureTitleY=lineY+6;'));
assert.ok(archivePdfSource.includes("doc.text('RESPONSÁVEL PELA ENTREGA',left+blockWidth/2,signatureTitleY"));
assert.ok(archivePdfSource.includes("doc.text('RESPONSÁVEL PELO RECEBIMENTO',right+blockWidth/2,signatureTitleY"));
assert.ok(!archivePdfSource.includes("doc.text('RESPONSÁVEL PELO RECEBIMENTO',right+blockWidth/2,lineY-"));
assert.ok(archivePdfSource.includes('const step=3.4'));
assert.ok(archivePdfSource.includes('drawLines(column.names,column.x,nameY)'));
assert.ok(archivePdfSource.includes('drawLines(column.jobs,column.x,jobY)'));
assert.ok(archivePdfSource.includes('drawLines(column.dates,column.x,dateY)'));
assert.ok(archivePanel.includes('signatureDescription(signatures)'),'Exibe os cargos efetivamente consultados no servidor ao emitir');

const reportSelection={receiverId:participantAssigneeId(externalParticipant.id)};
const explicitlySelected=resolveArchiveReportSignatures([pending],{},externalDirectory,issuer,reportSelection);
assert.equal(explicitlySelected.sender,issuer);
assert.equal(explicitlySelected.receiver?.name,externalParticipant.name);
assert.equal(explicitlySelected.receiver?.jobTitle,externalParticipant.jobTitle);
assert.ok(createArchiveReportPdf([pending],stages,'filtered',new Date(),explicitlySelected.sender,true,explicitlySelected.receiver).output().includes('ARQUIVISTA EXTERNO'));
const bothSelected=resolveArchiveReportSignatures([archived,routed],assignments,[...responsibleUsers,...externalDirectory],issuer,{senderId:'sender',receiverId:reportSelection.receiverId});
assert.equal(bothSelected.sender?.jobTitle,'ANALISTA TESTE');
assert.equal(bothSelected.receiver?.jobTitle,'ARQUIVISTA EXTERNO');
const changedSelection=resolveArchiveReportSignatures([archived],{},buildAssigneeDirectory([],[updatedParticipant]),issuer,reportSelection);
assert.equal(changedSelection.receiver?.jobTitle,'ARQUIVISTA ATUALIZADO');
const inactiveSelected=resolveArchiveReportSignatures([pending],{},buildAssigneeDirectory([],[{...externalParticipant,active:false}]),issuer,reportSelection);
assert.equal(inactiveSelected.receiver,undefined);
assert.match(inactiveSelected.warning||'',/indisponíveis/);
assert.ok(archivePanel.includes('Responsável pelo recebimento do relatório'));
assert.ok(archivePanel.includes('archiveReportSignatures?.(candidates,archiveSignerSelection)'));
assert.ok(liveIdentitySource.includes('selection.receiverId||rules.byFunction'));

const sharedArchiveApp=readFileSync('src/App.tsx','utf8');
const sharedArchiveIdentity=readFileSync('src/components/AccountManagementView.tsx','utf8');
assert.ok(sharedArchiveApp.includes('sharedParticipants={transferParticipants}'));
assert.ok(sharedArchiveApp.includes('archiveReportDirectory={assigneeDirectory}'));
assert.ok(sharedArchiveIdentity.includes('const participants=sharedParticipants??localParticipants'));
assert.ok(sharedArchiveApp.includes('readWorkflowParticipantsFromServer()'));
assert.ok(archivePanel.includes('Atualizar cadastros'));
assert.ok(archivePanel.includes('Cargo aguardando atualização'));

// Padrões de assinatura persistem entre montagens, sem misturar usuários ou destinos.
import {readArchiveSignerDefaults,saveArchiveSignerDefaults} from '../src/utils/archiveSignerDefaults';
const savedSigners=new Map<string,string>();
const signerStorage={getItem:(key:string)=>savedSigners.get(key)||null,setItem:(key:string,value:string)=>{savedSigners.set(key,value);}};
assert.equal(saveArchiveSignerDefaults(signerStorage,'user-a','archive',{senderId:'sender',receiverId:'receiver'}),true);
assert.deepEqual(readArchiveSignerDefaults(signerStorage,'user-a','archive'),{senderId:'sender',receiverId:'receiver'});
assert.equal(readArchiveSignerDefaults(signerStorage,'user-a','finance').receiverId,undefined);
assert.equal(readArchiveSignerDefaults(signerStorage,'user-b','archive').senderId,undefined);
assert.equal(saveArchiveSignerDefaults(signerStorage,'user-a','finance',{receiverId:'finance-receiver'}),true);
assert.equal(saveArchiveSignerDefaults(signerStorage,'user-a','archive',{senderId:'sender',receiverId:undefined}),true);
assert.equal(readArchiveSignerDefaults(signerStorage,'user-a','archive').receiverId,undefined);
assert.equal(readArchiveSignerDefaults(signerStorage,'user-a','finance').receiverId,'finance-receiver');
