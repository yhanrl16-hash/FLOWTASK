import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import type {ProcessTask,Stage,StageTimerRecord} from '../src/types';
import {buildAllProcessesSpreadsheet,buildTechnicalProcessesSpreadsheet,ADMIN_EXPORT_HEADERS,processCsvCell,exportAllProcessesSpreadsheet} from '../src/utils/processSpreadsheet';
import {getExportFile,clearExportFile} from '../src/utils/exportDownload';
const now=new Date('2026-11-27T15:00:00Z');
const stages=[{id:'review',name:'Em Conferência',order:2},{id:'archive',name:'Arquivo',order:3},{id:'final',name:'Finalizado',order:4,isFinal:true}] as Stage[];
const timer=(id:string,endedAt:string,status:StageTimerRecord['status']='concluido_no_prazo')=>({id,stageId:'review',stageName:'Em Conferência',startedAt:'2026-11-25T10:00:00Z',endedAt,status} as StageTimerRecord);
const task={id:'a',processNumber:'PROC-TESTE',category:'Distrato Bilateral',clientId:'0000123',clientName:'Titular; "Teste"',quadra:'03A',lote:'002',currentStageId:'archive',openedAt:'2026-11-25T10:00:00Z',currentStageStartedAt:'2026-11-26T15:00:00Z',customFields:{Venda:'0004','Cidade da Obra':'Cidade sintética','UF da Obra':'TO','CCI':'0012'},timers:[timer('old','2026-11-25T11:00:00Z'),timer('new','2026-11-26T15:00:00Z'),timer('cancel','2026-11-27T11:00:00Z','cancelado')],isArchived:true,archivedAt:'2026-11-27T13:00:00Z',history:[],approvals:[]} as unknown as ProcessTask;
const closed={...task,id:'b',currentStageId:'final',approvalEffectiveRegistration:{approvedAt:'2026-11-26T15:11:00Z',registeredAt:'2026-11-27T14:00:00Z',registeredBy:'Operador',registeredById:'u'},completionRegistration:{registeredAt:'2026-11-26T16:21:42Z',registeredBy:'Operador',registeredById:'u',stageId:'final'}};
const result=buildTechnicalProcessesSpreadsheet([task,closed],stages,now);
const value=(i:number,header:string)=>result.rows[i][result.headers.indexOf(header)];
assert.equal(result.count,2);
assert.equal(value(0,'ID do cliente'),'0000123');
assert.equal(value(0,'Venda'),'0004');
assert.equal(value(0,'Lote'),'002');
assert.equal(value(0,'Cidade cadastrada (importada)'),'Cidade sintética');
assert.equal(value(0,'Data de conclusão formal'),'');
assert.equal(value(0,'Hora de conclusão formal'),'');
assert.equal(value(0,'Hora de arquivamento'),'10:00:00');
assert.equal(value(0,'Último encerramento — Em Conferência [review] — Hora'),'12:00:00');
assert.equal(value(0,'Último encerramento — Arquivo [archive] — Data'),'');
assert.equal(value(1,'Data de conclusão formal'),'26/11/2026');
assert.equal(value(1,'Hora de conclusão formal'),'13:21:42');
assert.equal(value(0,'Hora da aprovação efetiva'),'');
assert.equal(value(1,'Data da aprovação efetiva'),'26/11/2026');
assert.equal(value(1,'Hora da aprovação efetiva'),'12:11:00');
assert.equal(value(1,'Fonte da aprovação'),'Informado manualmente');
assert.ok(result.csv.startsWith('\uFEFF'));
assert.ok(result.csv.includes('"Titular; ""Teste"""'));
assert.equal(processCsvCell('=1+1'),'"\'=1+1"');
assert.equal(processCsvCell('  @SUM(A1)'),'"\'  @SUM(A1)"');
assert.equal(processCsvCell('0000123'),'"0000123"');
assert.ok(result.rows.every(row=>row.length===result.headers.length));
assert.throws(()=>buildAllProcessesSpreadsheet([task,task],stages,now),/duplicados/);
const incomplete=buildTechnicalProcessesSpreadsheet([{...closed,completionRegistration:{...closed.completionRegistration,registeredAt:'2026-02-30T10:00:00Z'}}],stages,now);
assert.equal(incomplete.rows[0][incomplete.headers.indexOf('Hora de conclusão formal')],'');
(globalThis as any).document={body:{appendChild(){}},createElement:()=>({click(){},remove(){}})};
exportAllProcessesSpreadsheet([task,closed],stages,now);
assert.match(getExportFile()!.name,/FLOWTASK_Todos_os_Processos_.*\.csv$/);
clearExportFile();delete (globalThis as any).document;
const app=readFileSync('src/App.tsx','utf8');
const list=readFileSync('src/components/ProcessListView.tsx','utf8');
assert.equal((app.match(/\benableProcessSpreadsheet\b/g)||[]).length,1);
assert.match(app,/processSpreadsheetReady=\{sharedReady&&sharedStagesReady/);
assert.match(list,/buildAllProcessesSpreadsheet\(tasks,stages,now,exportHeaderOrder\)/);
assert.match(list,/buildProcessXlsx\(result.headers,result.rows,buildIndividualProcessSheets\(/);
assert.doesNotMatch(list,/buildAllProcessesSpreadsheet\(filteredTasks/);
console.log('Planilha integral: fontes reais, horários explícitos, etapas, dados ausentes, exportação e proteção de células.');

const template=buildAllProcessesSpreadsheet([task,closed],stages,now);
assert.deepEqual(template.headers,[...ADMIN_EXPORT_HEADERS]);
assert.equal(template.headers.length,35);
assert.ok(template.rows.every(row=>row.length===35));
const cell=(i:number,label:typeof ADMIN_EXPORT_HEADERS[number])=>template.rows[i][template.headers.indexOf(label)];
assert.equal(cell(0,'CÓD. CLIENTE'),'0000123');
assert.equal(cell(0,'VENDA'),'0004');
assert.equal(cell(0,'CCI'),'0012');
assert.equal(template.headers[8],'CCI');
assert.equal(template.headers[9],'VALOR DO DISTRATO');
assert.equal(cell(0,'IDENTIFICADOR'),'QD 03A LT 002');
assert.equal(cell(0,'DATA E HORA DA APROVAÇÃO'),'');
assert.equal(cell(1,'DATA E HORA DA APROVAÇÃO'),'26/11/2026 12:11:00');
assert.equal(cell(0,'VALOR A SER PROVISIONADO'),'');
assert.equal(cell(0,'STATUS DO PROCESSO'),'Arquivo');
assert.ok(!template.headers.some(h=>['N° ASSISTENTE','INSUMO IPTU','DATA E HORA DA ASSISTENTE','INSUMO DISTRATO','INSUMO DISTRAT'].includes(h)));
assert.equal(cell(0,'VALOR NOTIF. CARTÓRIO'),'0');
assert.equal(cell(0,'ANO REF. IPTU'),'0');

const columns = ['LOTEAMENTO','CPF/CNPJ DO CLIENTE','INSUMO DISTRATO','INSUMO IPTU','DATA E HORA DA ASSISTENTE','N° ASSISTENTE'];
const originalValues = ['Loteamento sintético','00000000001','D-001','I-002','27/11/2026 08:30:00','000034'];
const importedTask: ProcessTask = {
 ...task,
 csvImport:{source:'administrative-csv',key:'OB0004',importedAt:now.toISOString(),importedBy:'Operador',amountMeaning:'sourceValues',headers:columns,row:originalValues},
};
const mapped = buildAllProcessesSpreadsheet([importedTask],stages,now,['INSUMO DISTRATO','INSUMO DISTRAT']);
assert.deepEqual(mapped.headers,[...ADMIN_EXPORT_HEADERS]);
assert.ok(!mapped.csv.includes('D-001'));
assert.equal(importedTask.csvImport?.row[2],'D-001');
for(const index of [0,1]){
 assert.equal(mapped.rows[0][mapped.headers.indexOf(columns[index] as typeof ADMIN_EXPORT_HEADERS[number])],originalValues[index]);
}
assert.equal(mapped.rows[0][mapped.headers.indexOf('PROCESSOS DE PGTO')],'000034');
assert.equal(mapped.rows[0][mapped.headers.indexOf('CHAVE')],'OB0004');

const reordered=buildAllProcessesSpreadsheet([task],stages,now,['VENDA','CÓD. CLIENTE','VENDA','desconhecido']);
assert.deepEqual(reordered.headers.slice(0,2),['VENDA','CÓD. CLIENTE']);
assert.deepEqual(reordered.rows[0].slice(0,2),['0004','0000123']);
assert.equal(new Set(reordered.headers).size,35);

const legacyOrder=ADMIN_EXPORT_HEADERS.filter(header=>header!=='CCI');
const migrated=buildAllProcessesSpreadsheet([task],stages,now,legacyOrder);
assert.deepEqual(migrated.headers,[...ADMIN_EXPORT_HEADERS]);
const cciFromCsv=buildAllProcessesSpreadsheet([{...importedTask,customFields:{},csvImport:{...importedTask.csvImport!,headers:['CCI'],row:['0000987']}}],stages,now);
assert.equal(cciFromCsv.rows[0][8],'0000987');
const absentCci=buildAllProcessesSpreadsheet([{...task,customFields:{}}],stages,now);
assert.equal(absentCci.rows[0][8],'');
const municipalCci=buildAllProcessesSpreadsheet([{...task,customFields:{'Inscrição Imobiliária':'001234'}}],stages,now);
assert.equal(municipalCci.rows[0][8],'001234');
const customOrder=buildAllProcessesSpreadsheet([task],stages,now,['CPF/CNPJ DO CLIENTE','VENDA']);
assert.deepEqual(customOrder.headers.slice(0,3),['CPF/CNPJ DO CLIENTE','CCI','VENDA']);

const refsTask={...task,processNumber:'00073744',paymentEntries:[
 {id:'p1',processNumber:'006364',status:'programado',sourceId:'iptu'},
 {id:'p2',processNumber:'006364',status:'pago',sourceId:'costs'},
 {id:'p3',processNumber:'6447',status:'programado',sourceId:'refund:1'},
 {id:'p4',processNumber:'9999',status:'cancelado',sourceId:'refund:2'}
] as ProcessTask['paymentEntries'],paymentProcessNumber:'9999'};
const refs=buildAllProcessesSpreadsheet([refsTask],stages,now,['PROCESSOS DE PGTO','Nº DO PROCESSO','VENDA']);
assert.deepEqual(refs.headers.slice(0,3),['PROCESSOS DE PGTO','Nº DO PROCESSO','VENDA']);
assert.deepEqual(refs.rows[0].slice(0,3),['006364 / 6447','00073744','0004']);
assert.equal(cell(0,'PROCESSOS DE PGTO'),'');
const tech=buildTechnicalProcessesSpreadsheet([refsTask],stages,now);
assert.equal(tech.rows[0][tech.headers.indexOf('Número do processo')],'00073744');
assert.equal(tech.rows[0][tech.headers.indexOf('Números dos processos de pagamento')],'006364 / 6447');
const legacyRefs=buildAllProcessesSpreadsheet([{...task,paymentProcessNumber:'005473'}],stages,now);
assert.equal(legacyRefs.rows[0][legacyRefs.headers.indexOf('PROCESSOS DE PGTO')],'005473');
const oldHeaders=ADMIN_EXPORT_HEADERS.filter(h=>h!=='Nº DO PROCESSO'&&h!=='PROCESSOS DE PGTO');
const oldOrder=buildAllProcessesSpreadsheet([task],stages,now,oldHeaders);
assert.deepEqual(oldOrder.headers,[...oldHeaders,'Nº DO PROCESSO','PROCESSOS DE PGTO']);
