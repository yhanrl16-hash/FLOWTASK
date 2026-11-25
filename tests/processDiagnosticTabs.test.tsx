import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import type {ProcessTask,Stage} from '../src/types';
import {
 PROCESS_DIAGNOSTIC_TABS,buildProcessTabSections,renderProcessTabDiagnostics,
 type ProcessDiagnosticConfigurationSnapshot
} from '../src/utils/processDiagnosticTabs';
import {buildEditorProcessDiagnosticLog,buildProcessDiagnosticLog} from '../src/utils/processDiagnosticLog';
import {simulateInstallmentMaintenance} from '../src/utils/installmentMaintenance';

const maintenance=simulateInstallmentMaintenance(900,3,{1:10000,2:20000});
const task={
 id:'sample-internal',processNumber:'PROC-TEST-0123',processType:'UNILATERAL',
 category:'Distrato Unilateral',
 clientName:'NOME_RESTRITO_NAO_EXPORTAR',clientDoc:'01234567890',
 clientId:'CODIGO_RESTRITO_NAO_EXPORTAR',
 taskName:'TITULO_SENSIVEL_NAO_EXPORTAR',enterprise:'TEST-OBRA',
 loteamento:'LOTE_SENSIVEL_NAO_EXPORTAR',quadra:'01',lote:'02',
 currentStageId:'stage-a',currentStageStartedAt:'2026-11-23T12:00:00.000Z',
 currentStageDeadlineAt:'2026-11-25T12:00:00.000Z',
 adminCancellationData:{
  refundBaseAmount:900,iptuPendingAmount:350,legacyIptuConfirmed:false,
  iptuBaseValue:0,iptuAdminRate:8,iptuYearDivisor:360,
  iptuRevenueItems:[],costRevenueItems:[],inspectionCost:5,
  importedFinancials:undefined,
 },
 distratoData:{
  paidPrincipalAmount:1000,totalPaidAmount:1000,retentionPercentage:10,
  calculatedRetentionAmount:100,totalToReceive:900,outstandingIptuAmount:0,outstandingSaleCostsAmount:0,
 },
 installmentMaintenance:{
  totalAmount:900,count:3,updatedAt:'2026-11-23T13:00:00.000Z',
  fixedCents:{1:10000,2:20000},rows:maintenance.rows,
 },
 documents:[{id:'d1',name:'ARQUIVO_RESTRITO_NAO_EXPORTAR'}],
 comments:[{id:'c1',content:'COMENTARIO_RESTRITO_NAO_EXPORTAR',createdAt:'2026-11-23T12:20:00.000Z'}],
 pendings:[{id:'p1',status:'pendente',description:'PENDENCIA_SENSIVEL_NAO_EXPORTAR',assignee:'SECRET_NAME'}],
 approvals:[],history:[],timers:[],auditLogs:[],customFields:{
  'Observações':'OUTRO_SEGREDO_NAO_EXPORTAR','CPF':'016999888777',
 },
 paymentAllocations:{
  iptu:{amount:100,paymentDate:'',paymentProcessNumber:'REF_SIGILOSA_NAO_EXPORTAR'},
  costs:{amount:200,paymentDate:'',paymentProcessNumber:'REF_SIGILOSA_NAO_EXPORTAR'},
  provisioned:{amount:600,paymentDate:'',paymentProcessNumber:'REF_SIGILOSA_NAO_EXPORTAR'},
 },
 generatedProcessComment:'COMENTARIO_OFICIAL_SECRETO_NAO_EXPORTAR',
} as unknown as ProcessTask;
const stages=[{id:'stage-a',name:'Em conferência'}] as Stage[];
const config:ProcessDiagnosticConfigurationSnapshot={
 origin:'teste de configuração local',capturedAt:'2026-11-23T14:00:00.000Z',
 officialFormulas:[{id:'totalPaid',steps:[{field:'principal',operator:'+'}]}],
 calcSettings:{
  defaultRetentionPercentage:20,defaultIptuAdminRate:8,maxInspectionDays:30,
  residualCentInstallmentRule:'last_installment',
 },
 advancedRuleIds:['RULE-001'],activeCostTypeIds:['CARTORIO','VISTORIA'],
 customizedModelIds:['refund_with'],
};
const old=JSON.stringify(task);
const sections=buildProcessTabSections(task,stages,config);
const ids=sections.map(s=>s.id);
assert.equal(ids.length,PROCESS_DIAGNOSTIC_TABS.length-1,
 'Acordo é a única aba condicional que não integra um distrato sem vínculo');
assert.ok(!ids.includes('acordo'));
for(const section of sections){
 assert.ok(section.source.includes('src/')||section.id==='etapas'||section.id==='comentarios'||section.id==='pendencias'||section.id==='documentos'||section.id==='aprovacao'||section.id==='pagamento'||section.id==='maintenance');
 assert.ok(section.rows.some(x=>x.includes('CONFIGURAÇÕES APLICÁVEIS:')),
  'Todas as abas devem indicar a configuração usada');
 assert.ok(section.checks.length>0,'Aba sem regras de conferência: '+section.id);
}
const tech=buildEditorProcessDiagnosticLog(task,stages,new Date('2026-11-23T14:05:00.000Z'),config);
assert.match(tech,/ABA: Resumo e dados do cliente/);
assert.match(tech,/ABA: Distrato/);
assert.match(tech,/ABA: Cancelamento ADM/);
assert.match(tech,/ABA: Manutenção de parcelas/);
assert.match(tech,/ABA: Pagamento/);
assert.match(tech,/Fórmula oficial totalPaid: \+ principal/);
assert.match(tech,/IPTU taxa efetiva salva no processo: 8/);
assert.match(tech,/Tipos ativos de custas do catálogo local: CARTORIO, VISTORIA/);
assert.match(tech,/OBJETIVO PARA O EDITOR/);
assert.match(tech,/correção genérica com testes de regressão/);
assert.match(tech,/REGRA|regra/);
assert.match(tech,/não atribuir automaticamente ao titular/i);
for(const privateString of [
 'NOME_RESTRITO_NAO_EXPORTAR','01234567890','CODIGO_RESTRITO_NAO_EXPORTAR',
 'TITULO_SENSIVEL_NAO_EXPORTAR','LOTE_SENSIVEL_NAO_EXPORTAR',
 'ARQUIVO_RESTRITO_NAO_EXPORTAR','COMENTARIO_RESTRITO_NAO_EXPORTAR',
 'PENDENCIA_SENSIVEL_NAO_EXPORTAR','OUTRO_SEGREDO_NAO_EXPORTAR',
 'COMENTARIO_OFICIAL_SECRETO_NAO_EXPORTAR','REF_SIGILOSA_NAO_EXPORTAR'
])assert.ok(!tech.includes(privateString),'Dado pessoal ou textual vazou no relatório técnico: '+privateString);
const selected=buildEditorProcessDiagnosticLog(task,stages,new Date('2026-11-23T14:05:00.000Z'),config,'maintenance');
assert.match(selected,/Aba: maintenance/);
assert.match(selected,/PARC\. 1 = R\$\s*100,00/);
assert.match(selected,/PARC\. 3 = R\$\s*600,00/);
assert.doesNotMatch(selected,/ABA: Cancelamento ADM/,'Log escolhido não deve conter outras abas');
const full=buildProcessDiagnosticLog(task,stages,new Date('2026-11-23T14:05:00.000Z'),config);
assert.match(full,/REVISÃO TÉCNICA POR ABA E CONFIGURAÇÃO VIGENTE/);
assert.match(full,/ABA: Manutenção de parcelas/);
assert.match(full,/ProcessTask.clientName = "NOME_RESTRITO_NAO_EXPORTAR"/,
 'O log completo mantém o contrato anterior com dados brutos, acompanhado de aviso de confidencialidade');
assert.equal(JSON.stringify(task),old,'Não alterar dados ao gerar relatórios');
const agreement=buildEditorProcessDiagnosticLog({...task,category:'Acordo Jurídico'},stages);
assert.match(agreement,/ABA: Acordo Jurídico/);
assert.match(agreement,/\[NÃO INFORMADO\]/);
const missing=buildEditorProcessDiagnosticLog({...task,installmentMaintenance:undefined},stages,undefined,config,'maintenance');
assert.match(missing,/Não há manutenção de parcelas vinculada/);
const invalid=buildEditorProcessDiagnosticLog({...task,distratoData:{...task.distratoData!,retentionPercentage:150}},stages);
assert.match(invalid,/FALHA DE AVALIAÇÃO/);
assert.doesNotMatch(invalid,/NOME_RESTRITO_NAO_EXPORTAR/);
const view=readFileSync('src/components/ProcessDetailModal.tsx','utf8');
for(const tab of PROCESS_DIAGNOSTIC_TABS){
 assert.ok(view.includes("id: '"+tab.id+"'"),'A aba '+tab.id+' deve existir no ProcessDetailModal e no catálogo do log');
}
assert.match(view,/downloadProcessTechnicalLog\(task,stages,visibleTab,/);
assert.match(view,/downloadProcessTechnicalLog\(task,stages,undefined,/);
assert.match(view,/downloadProcessDiagnosticLog\(task,stages,/);
console.log('Logs técnicos: correspondência com abas, configuração vigente, validação global, versão confidencial e proteção de dados OK.');

const paymentLog=buildEditorProcessDiagnosticLog({
 ...task,paymentEntries:[{
  id:'ID_INTERNO_PRIVADO',parcel:'PARCELA_PRIVADA',purpose:'DESCRICAO_PRIVADA',
  amountCents:12550,plannedDate:'2026-11-25',paidDate:'',processNumber:'REFERENCIA_PRIVADA',
  status:'programado',proof:'COMPROVANTE_PRIVADO',notes:'OBSERVACAO_PRIVADA',
  updatedAt:'2026-11-24T15:30:00.000Z',updatedBy:'AUTOR_PRIVADO',
 }],
},stages,undefined,config,'pagamento',{activeTab:'pagamento',syncState:'pendente'});
assert.match(paymentLog,/Formato do log: 2/);
assert.match(paymentLog,/sincronização: pendente/);
assert.match(paymentLog,/paymentEntries\[0\]\.amountCents = 12550/);
assert.match(paymentLog,/paymentEntries\[0\]\.plannedDate = 2026-11-25/);
assert.doesNotMatch(paymentLog,/_PRIVAD[AO]/);
