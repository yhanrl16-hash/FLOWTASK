import type {ProcessTask,Stage,User} from '../types';
import {dashboardAuditPeriodScope,type DashboardAuditMovementFilter} from './dashboardAuditPeriodScope';
import type {DashboardPeriodRange} from './dashboardPeriodRange';
import {dashboardSnapshot} from './dashboardSnapshot';
import {dashboardSlaBucket,isOperationallyActive,hasCorrectionRework,hasRepeatedStage,inspectionState,completionDuration,matchesDashboardSla} from './dashboardMetrics';
import {operationsSlaHealth,operationsStageVolume,operationsTrend,type OperationsPeriod} from './operationsCenter';
import {dashboardFinancialTotals} from './dashboardFinancialMetrics';
import {buildFinancialSummary,FINANCIAL_SUMMARY_RULES} from './financialSummary';
import {findDuplicateReviewPairs} from './processDuplicateReview';
import {buildAdvancedFlowAnalytics,buildFlowIntelligence} from './flowIntelligence';
import {isOpenPriorityProcess,resolveProcessPriority} from './processPriority';
import {isTaskCompletedOrFinal,calculateProcessSLA} from './sla';
import {downloadExport} from './exportDownload';
import {APP_VERSION} from '../services/releaseNotes';

const sum=(values:number[])=>values.reduce((a,b)=>a+b,0);
const repeated=(values:{key:string;row:number}[])=>{
 const map=new Map<string,number[]>();
 for(const {key,row} of values)if(key)map.set(key,[...(map.get(key)||[]),row]);
 return [...map].filter(([,rows])=>rows.length>1).map(([key,rows])=>({key,rows}));
};
const norm=(v:unknown)=>typeof v==='string'?v.trim().toUpperCase():'';
const percentage=(n:number,d:number)=>d>0?n/d*100:null;
const displayPct=(n:number|null)=>n===null?'Sem amostra':n.toLocaleString('pt-BR',{maximumFractionDigits:1})+'%';
const moneyKeys=['agreements','refunds','withheld','iptu','costs','lawyer','planned','paid'] as const;
const dateInBucket=(stamp:string|undefined,start:number,end:number,now:Date)=>{
 const ms=Date.parse(stamp||'');return Number.isFinite(ms)&&ms>=start&&ms<end&&ms<=now.getTime();
};
/** Read-only snapshot. Process references are restricted to internal IDs/numbers.
 * No client name, CPF/CNPJ, documents, comments, raw custom fields or credentials. */
export function buildDashboardDataAudit(args:{tasks:ProcessTask[];stages:Stage[];users:User[];now:Date;category:string;period:OperationsPeriod;dataReady:boolean;clockReady:boolean;flowCommand?:Record<string,unknown>;globalRange?:DashboardPeriodRange;movementFilter?:DashboardAuditMovementFilter}){
 const {tasks,stages,users,now,category,period,dataReady,clockReady}=args;
 if(!dataReady)throw Error('Base compartilhada ainda não confirmada.');
 const scope=tasks.filter(t=>category==='all'||t.category===category);
 const indexed=tasks.map((task,i)=>({task,row:i+1})).filter(({task})=>category==='all'||task.category===category);
 const periodScope=args.globalRange?dashboardAuditPeriodScope(tasks,category,args.globalRange,now,t=>isOperationallyActive(t,stages),args.movementFilter):null;
 const stock=periodScope?.counter.stock??scope;
 const snap=dashboardSnapshot(stock,stages,users,now,{registered:periodScope?.counter.registered??scope,financial:scope,financialRange:args.globalRange});
 const health=clockReady?operationsSlaHealth(stock,stages,now):null;
 const volume=operationsStageVolume(stock,stages);
 const trend=operationsTrend(scope,now,period);
 const finance=snap.finance;
 const rows=indexed.map(({task:t,row})=>{
  const active=isOperationallyActive(t,stages),bucket=clockReady?dashboardSlaBucket(t,stages,now):null;
  const priority=isOpenPriorityProcess(t,stages)?resolveProcessPriority(t,stages,now):null;
  const contributions=dashboardFinancialTotals([t],args.globalRange,now);
  let calculation=null;
  if(t.adminCancellationData||t.distratoData||t.agreementData){
   try{
    const f=buildFinancialSummary(t);
    calculation={totalPaid:f.totalPaid,retained:f.retained,retentionBase:f.retentionBase,retentionPercentage:f.retentionPercentage,base:f.base,accountingBalance:f.accountingBalance,deductionsTotal:f.deductionsTotal,provisioned:f.provisioned,allocationRows:f.allocationRows.map(a=>({number:a.number,amount:a.amount})),costDifference:f.unreconciledCostDifference,iptuPeriodError:Boolean(f.period.error)};
   }catch{calculation={error:'Cálculo indisponível'};}
  }
  return {row,inRegistrationScope:periodScope?.registered.has(row)??true,inStockScope:periodScope?.stock.has(row)??true,id:t.id,processNumber:t.processNumber,category:t.category,stageId:t.currentStageId,archived:Boolean(t.isArchived),active,final:isTaskCompletedOrFinal(t.currentStageId,stages),openedAt:t.openedAt,completedAt:t.completionRegistration?.registeredAt??null,completionDurationMs:completionDuration(t),slaBucket:bucket,slaDelayMs:bucket==='prazo_vencido'?calculateProcessSLA(t,stages,now).delayMs:null,overdue24h:clockReady?matchesDashboardSla(t,stages,now,'vencidos_24h'):null,overdue48h:clockReady?matchesDashboardSla(t,stages,now,'vencidos_48h'):null,priority:priority?.level??null,inspection:inspectionState(t,stages,now),correctionRework:hasCorrectionRework(t,stages,now),repeatedStage:hasRepeatedStage(t),financialContributions:contributions,calculation,
   timers:(t.timers||[]).map(a=>({id:a.id,stageId:a.stageId,startedAt:a.startedAt,endedAt:a.endedAt,status:a.status})),
   movements:(t.history||[]).map(h=>({timestamp:h.timestamp,previousStage:h.previousStageName,newStage:h.newStageName})),
   payments:(t.paymentEntries||[]).map(e=>({id:e.id,amountCents:e.amountCents,status:e.status}))};
 });
 const stockRows=rows.filter(r=>r.inStockScope),registeredRows=rows.filter(r=>r.inRegistrationScope);
 const stageRows=volume.map(({stage,count})=>({stageId:stage.id,stageName:stage.name,count,denominator:stockRows.filter(r=>r.active).length,percent:percentage(count,Math.max(1,snap.activeCount)),displayedPercent:displayPct(percentage(count,Math.max(1,snap.activeCount))),sourceRows:stockRows.filter(r=>r.active&&r.stageId===stage.id).map(r=>r.row)}));
 const chart=periodScope?.chart??trend.map(b=>({...b,entryRows:indexed.filter(({task:t})=>dateInBucket(t.openedAt,b.start,b.end,now)).map(r=>r.row),completionRows:indexed.filter(({task:t})=>dateInBucket(t.completionRegistration?.registeredAt,b.start,b.end,now)).map(r=>r.row)}));
 const checks:{name:string;reported:number;recomputed:number;difference:number;status:string}[]=[];
 const check=(name:string,reported:number,recomputed:number)=>checks.push({name,reported,recomputed,difference:reported-recomputed,status:reported===recomputed?'conciliado':'divergente'});
 check('Processos cadastrados',snap.totalTasks,registeredRows.length);
 check('Processos cadastrados versus IDs internos únicos',snap.totalTasks,new Set(registeredRows.map(r=>r.id).filter(Boolean)).size);
 check('Processos ativos',snap.activeCount,stockRows.filter(r=>r.active).length);
 check('Processos em etapa final',snap.emEtapaFinalCount,stockRows.filter(r=>r.final).length);
 check('Soma do volume das etapas versus ativos',sum(stageRows.map(s=>s.count)),snap.activeCount);
 check('Catálogo de etapas: contagem total mais etapas ausentes',sum(snap.stageStats.map(s=>s.count))+snap.missingStage,stock.length);
 for(const s of stageRows)check('Volume: '+s.stageName,s.count,s.sourceRows.length);
 if(health){
  check('SLA aferido',health.measured,stockRows.filter(r=>r.slaBucket!==null&&!['sem_sla','pausado'].includes(r.slaBucket)).length);
  check('SLA no prazo',health.onTime,stockRows.filter(r=>['dentro_do_prazo','proximo_do_vencimento','vencendo'].includes(r.slaBucket||'')).length);
  check('SLA vencido',health.overdue,stockRows.filter(r=>r.slaBucket==='prazo_vencido').length);
  check('SLA: no prazo + vencido',health.measured,health.onTime+health.overdue);
 }
 for(const b of chart){check('Entradas '+b.label,b.entries,b.entryRows.length);check('Conclusões '+b.label,b.completed,b.completionRows.length);}
 for(const key of moneyKeys){check('Financeiro '+key+' (centavos)',finance[key].cents,sum(rows.map(r=>r.financialContributions[key].cents)));check('Financeiro '+key+' (amostras)',finance[key].samples,sum(rows.map(r=>r.financialContributions[key].samples)));}
 const duplicates={
  scope:'Base global, inclusive categorias diferentes; coincidência não comprova duplicidade.',
  internalIds:repeated(tasks.map((t,i)=>({key:t.id,row:i+1}))),
  processNumbers:repeated(tasks.map((t,i)=>({key:norm(t.processNumber),row:i+1}))),
  stageIds:repeated(stages.map((s,i)=>({key:s.id,row:i+1}))),
  possibleProcessPairs:findDuplicateReviewPairs(tasks,stages).map(p=>({first:{id:p.first.id,number:p.first.processNumber},second:{id:p.second.id,number:p.second.processNumber},score:p.score,matchedFields:p.matchedFields,confidence:p.confidence,requiresBlock:p.requiresBlock,reasons:p.reasons})),
  repeatedRecords:rows.map(r=>({row:r.row,id:r.id,processNumber:r.processNumber,timerIds:repeated(r.timers.map((t,i)=>({key:t.id,row:i+1}))),paymentIds:repeated(r.payments.map((p,i)=>({key:p.id,row:i+1}))),movementSignatures:repeated(r.movements.map((h,i)=>({key:JSON.stringify([h.timestamp,h.previousStage,h.newStage]),row:i+1})))})).filter(r=>r.timerIds.length||r.paymentIds.length||r.movementSignatures.length)
 };
 const {responsibleStats,stageStats,expiredInspections,pendingInspections,finance:ignoredFinance,...snapshotCounts}=snap;
 const {metrics,pendingReasons,responsibles,...advanced}=buildAdvancedFlowAnalytics(scope,stages,now,clockReady);
 const {priorityProcessRows,oldestPending,...operationalMetrics}=metrics;
 const riskModel=buildFlowIntelligence(tasks,stages,new Date(Math.floor(now.getTime()/60000)*60000),48,clockReady);
 const scopeIds=new Set(scope.map(t=>t.id));
 const risks=riskModel.risks.filter(r=>scopeIds.has(r.taskId)).map(({taskId,kind,level})=>({taskId,kind,level}));
 const heatmap=periodScope?.heatmap??Array.from({length:35},(_,i)=>{
  const day=new Date(now.getFullYear(),now.getMonth(),now.getDate()-34+i);
  return {date:day.toLocaleDateString('pt-BR'),count:sum(rows.map(r=>r.movements.filter(h=>{const v=new Date(h.timestamp);return v.toDateString()===day.toDateString()&&v<=now;}).length))};
 });
 return {format:'FLOWTASK_DASHBOARD_DATA_AUDIT_V1',flowCommand:args.flowCommand??null,version:APP_VERSION,capturedAt:now.toISOString(),timezone:args.globalRange?'America/Sao_Paulo':Intl.DateTimeFormat().resolvedOptions().timeZone,filters:{category,period,globalRange:args.globalRange??null,movementRange:args.movementFilter?.range??null,dataReady,clockReady,globalCount:tasks.length,selectedCount:scope.length,registeredCount:registeredRows.length,stockCount:stockRows.length,undatedActive:periodScope?.counter.undatedActive??0},notes:['Snapshot atual, não histórico de alterações.','Cadastro por data de abertura; estoque operacional atual e valores financeiros por data específica. Riscos e analytics avançado ainda têm escopo de categoria sem recorte temporal.','Valores financeiros agregados em centavos; memória individual em reais.','Indicadores podem compartilhar processos legitimamente e não devem ser somados indiscriminadamente.','Conciliação interna não comprova correção das fontes ou das regras de negócio.','SLA ao vivo indisponível quando expediente não confirmado.','Duplicidades potenciais exigem revisão humana.','Não inclui relatórios personalizados ou cada visualização de módulos incorporados.'],
  formulas:{stagePercent:'100 × processos ativos na etapa / total de processos ativos',slaHealth:'100 × (SLA aferido − vencidos) / SLA aferido; exclui sem SLA e pausados',trend:'Uma entrada por openedAt e uma conclusão por completionRegistration.registeredAt dentro do período',rework:'Analytics: processo encaminhado a etapa de correção; snapshot legado: repetição de etapa (critérios distintos)',financial:'Soma em centavos das contribuições válidas por processo, separadas por rubrica; não somar IPTU administrativo com retenção judicial',financialRules:FINANCIAL_SUMMARY_RULES},
  indicators:{...snapshotCounts,...(!clockReady?{slaCount:null,pausedCount:null,dentroDoPrazo:null,proximoVencimento:null,vencendo:null,vencidos:null,vencidos24h:null,vencidos48h:null}:{}),expiredInspections:expiredInspections.length,pendingInspections:pendingInspections.length,health:health?{...health,displayedPercent:displayPct(health.percent)}:null,allStageCounts:stageStats.map(s=>({stageId:s.stage.id,stageName:s.stage.name,count:s.count})),responsibleCounts:responsibleStats.map((r,i)=>({userIndex:i+1,total:r.total,pendentes:r.pendentes,emAndamento:r.emAndamento,vencidas:clockReady?r.vencidas:null,finalizadas:r.finalizadas,avgDuration:r.avgDuration})),stageVolume:stageRows,topFiveStages:[...stageRows].sort((a,b)=>b.count-a.count).slice(0,5),trend:chart,heatmap,finance,risks,attentionProcessIds:[...new Set(risks.filter(r=>r.level==='critical'||r.level==='high').map(r=>r.taskId))].slice(0,3),priorityHighOrUrgent:stockRows.filter(r=>r.priority==='alta'||r.priority==='urgente').map(r=>r.row),advanced:{...advanced,metrics:operationalMetrics}},checks,duplicates,processRows:rows,globalProcessIndex:tasks.map((t,i)=>({row:i+1,id:t.id,processNumber:t.processNumber,category:t.category,stageId:t.currentStageId}))};
}
export function downloadDashboardDataAudit(args:Parameters<typeof buildDashboardDataAudit>[0]){
 const report=buildDashboardDataAudit(args);
 downloadExport(new Blob([JSON.stringify(report,null,2)],{type:'application/json;charset=utf-8'}),'FLOWTASK_Auditoria_Dashboard_'+args.now.toISOString().replace(/[:.]/g,'-')+'.json');
 return report;
}
