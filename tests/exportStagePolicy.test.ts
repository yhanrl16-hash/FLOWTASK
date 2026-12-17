import assert from 'node:assert/strict';
import type {PendingItem,ProcessTask,Stage} from '../src/types';
import {ADMIN_EXPORT_HEADERS,buildAllProcessesSpreadsheet} from '../src/utils/processSpreadsheet';
import {EXPORT_FIELD_MILESTONES,exportFieldStage,atFinancialProgramming} from '../src/utils/exportStagePolicy';
import {exportCompletenessPendings} from '../src/utils/exportCompletenessPendings';
import {stageReviewPendings,PAYMENT_SCHEDULING_PENDING_PREFIX} from '../src/utils/postApprovalRequirements';
import {visibleProcessPendings} from '../src/utils/visibleProcessPendings';
import {buildSystemPendingNote} from '../src/utils/systemPendingNote';
import {TAX_CONTROL_DEBT_PENDING_ID,taxDebtPendingApplies} from '../src/utils/taxControlDebtPending';
import {spreadsheetCellValue} from '../src/utils/allProcessesImport';
const now=new Date('2026-12-17T12:00:00Z'),at=now.toISOString();
const stages=[{id:'registration',name:'Cadastro',order:10},{id:'review',name:'Em Conferência',order:20},
 {id:'approval-wait',name:'Aguardando Aprovação',order:30,isApprovalStage:true},{id:'approval',name:'Em Aprovação',order:40,isApprovalStage:true},
 {id:'signature',name:'Aguardando Assinatura',order:50,isPaymentStage:true,sidebarGroup:'payments'},
 {id:'programming',name:'Programação Financeira',order:60},{id:'payment',name:'Pagamento em andamento',order:70},
 {id:'final',name:'Finalizado',order:80,isFinal:true},{id:'cancel',name:'Cancelado',order:90,isCanceled:true}] as Stage[];
const item=(id:string,description:string)=>({id,description,status:'pendente',assignee:'Teste',deadline:'',createdAt:at}) as PendingItem;
const task={id:'stage-policy',processNumber:'PROC-TEST',currentStageId:'registration',category:'Distrato Unilateral',customFields:{},history:[],approvals:[],auditLogs:[],paymentEntries:[],comments:[],documents:[],pendings:[
 item('legacy-payment','Informar data e número do processo de pagamento — IPTU (1)'),
 item('legacy-tax','Lançar os débitos de IPTU no Controle de Tributos'),
 item('export-completeness:old','Exportação — preencher DATA E HORA DA APROVAÇÃO')],
 adminCancellationData:{refundBaseAmount:1000,iptuRevenueItems:[{id:'iptu',costTypeId:'iptu',description:'IPTU',year:2026,period:'2026',amount:50}],cartorioCostsAmount:30}} as unknown as ProcessTask;
const thresholds={registration:10,review:20,approval:30,afterApproval:50,programming:60,optional:Infinity,derived:Infinity};
assert.deepEqual(new Set(Object.keys(EXPORT_FIELD_MILESTONES)),new Set(ADMIN_EXPORT_HEADERS));
for(const stage of stages){
 const t={...task,currentStageId:stage.id};
 for(const header of ADMIN_EXPORT_HEADERS){
  const expected=!stage.isCanceled&&stage.order>=thresholds[EXPORT_FIELD_MILESTONES[header]];
  assert.equal(exportFieldStage(t,header,stages).required,expected,stage.name+' / '+header);
 }
 const p=exportCompletenessPendings(t,stages,now);
 assert.ok(p.every(x=>exportFieldStage(t,decodeURIComponent(x.id.slice('export-completeness:'.length)),stages).required));
 const active=stageReviewPendings(t,stages,at).filter(p=>p.status==='pendente'||p.status==='em_andamento');
 const visible=visibleProcessPendings(t,stages,at);
 const eligible=stage.order>=60&&!stage.isCanceled;
 assert.equal(atFinancialProgramming(t,stages),eligible);
 if(!eligible){
  assert.ok(!active.some(p=>p.id.startsWith(PAYMENT_SCHEDULING_PENDING_PREFIX)));
  assert.ok(!visible.some(p=>p.id==='legacy-payment'||p.id==='legacy-tax'||p.id===TAX_CONTROL_DEBT_PENDING_ID));
  assert.ok(!taxDebtPendingApplies(t,stages));
  assert.doesNotMatch(buildSystemPendingNote([t],stages,now).content,/Informar data e número do processo de pagamento|Lançar os débitos de IPTU no Controle de Tributos/);
 }
 assert.ok(!visible.some(p=>p.id.startsWith('export-completeness:')));
}
const late={...task,currentStageId:'programming'};
assert.ok(stageReviewPendings(late,stages,at).some(p=>p.id.startsWith(PAYMENT_SCHEDULING_PENDING_PREFIX)&&p.status==='pendente'));
const returned={...late,currentStageId:'signature',pendings:stageReviewPendings(late,stages,at)};
assert.ok(!visibleProcessPendings(returned,stages,at).some(p=>p.id.startsWith(PAYMENT_SCHEDULING_PENDING_PREFIX)));
assert.equal(atFinancialProgramming(late,stages.filter(s=>s.id!=='programming')),false);
assert.equal(exportCompletenessPendings({...task,currentStageId:'unknown'},stages,now).length,0);
assert.equal(exportCompletenessPendings(task,[],now).length,0);
const sheet=buildAllProcessesSpreadsheet([task],stages,now);
const cell=(h:typeof ADMIN_EXPORT_HEADERS[number])=>sheet.rows[0][sheet.headers.indexOf(h)];
assert.equal(cell('DATA E HORA DA APROVAÇÃO'),'Aguardando aprovação');
assert.equal(cell('PROCESSOS DE PGTO'),'Aguardando programação financeira');
assert.equal(cell('DATA DA VISTORIA'),'Aguardando conferência');
for(const marker of ['Aguardando cadastro','Etapa não identificada','Etapa não definida','Processo cancelado'])assert.equal(spreadsheetCellValue('NOME DO CLIENTE',marker),'');
console.log('Todas as colunas e pendências financeiras respeitam a etapa atual.');
