import type {ProcessTask,Stage,User} from '../types';
import type {DashboardPeriodRange} from './dashboardPeriodRange';
import {archiveNavigationCount,getArchiveNavigationBuckets} from './archiveNavigation';
import {approvalNavigationCount} from './approvalNavigation';
import {getProcessesInNavigationGroup} from './processNavigationCounts';
import {isOperationallyActive,dashboardSlaBucket,matchesDashboardSla,matchesDashboardStage,hasRepeatedStage,completionDuration,inspectionState} from './dashboardMetrics';
import {dashboardFinancialTotals} from './dashboardFinancialMetrics';
import {calculateProcessSLA,formatDuration,isTaskCompletedOrFinal,isTaskCanceled} from './sla';
import {pendingsWithSavedReview} from './reviewPendings';
import {resolveProcessPriority,isOpenPriorityProcess} from './processPriority';
import {formatBRL} from './processCalculations';

export function dashboardSnapshot(tasks:ProcessTask[],stages:Stage[],users:User[],now:Date,scopes?:{registered:ProcessTask[];financial:ProcessTask[];financialRange?:DashboardPeriodRange}){
 const registered=scopes?.registered??tasks;
 const financial=scopes?.financial??tasks;
  const activeCount=tasks.filter(t=>isOperationallyActive(t,stages)).length;
  const slaCount=tasks.filter(t=>!['sem_sla','pausado'].includes(dashboardSlaBucket(t,stages,now))).length;
  const pausedCount=tasks.filter(t=>dashboardSlaBucket(t,stages,now)==='pausado').length;
  const totalTasks = registered.length;
  const emConferenciaCount = tasks.filter(t=>matchesDashboardStage(t,stages,'__conferencia',now)).length;
  // Os KPIs de grupos contam os mesmos processos das abas laterais e listas,
  // inclusive etapas personalizadas ou associadas a mais de uma aba.
  const emAprovacaoCount = approvalNavigationCount(tasks,stages,now);
  const aguardandoPagamentoCount = getProcessesInNavigationGroup(tasks,stages,'payments').length;
  const pagamentoEmAndamentoCount = tasks.filter(t=>matchesDashboardStage(t,stages,'__pagamento_andamento',now)).length;
  const finalizadosCount = getProcessesInNavigationGroup(tasks,stages,'completed').length;
  // Participar da aba Finalizados não equivale necessariamente a estar concluído.
  const emEtapaFinalCount=tasks.filter(t=>isTaskCompletedOrFinal(t.currentStageId,stages)).length;
  const canceladosCount = tasks.filter((t) => isTaskCanceled(t.currentStageId, stages)).length;

  let dentroDoPrazo = 0;
  let proximoVencimento = 0;
  let vencendo = 0;
  let vencidos = 0;
  let vencidos24h = 0;
  let vencidos48h = 0;

  tasks.forEach(t=>{
    const bucket=dashboardSlaBucket(t,stages,now);
    if(bucket==='prazo_vencido'){
      vencidos++;
      if(matchesDashboardSla(t,stages,now,'vencidos_24h'))vencidos24h++;
      if(matchesDashboardSla(t,stages,now,'vencidos_48h'))vencidos48h++;
    }else if(bucket==='vencendo')vencendo++;
    else if(bucket==='proximo_do_vencimento')proximoVencimento++;
    else if(bucket==='dentro_do_prazo')dentroDoPrazo++;
  });

  const responsibleStats = users.map((user) => {
    const userTasks = tasks.filter(
      (t) => (t.currentAssignee||'').trim().toLowerCase() === user.name.trim().toLowerCase()
    );

    let pendentesCount = 0;
    let emAndamentoCount = 0;
    let vencidasCount = 0;
    let finalizadasCount = 0;
    let totalCompletedDurationMs = 0;
    let completedItemsCount = 0;

    userTasks.forEach((t) => {
      const isCompleted = isTaskCompletedOrFinal(t.currentStageId, stages);
      const slaActive = dashboardSlaBucket(t,stages,now)==='prazo_vencido';
      const sla = calculateProcessSLA(t, stages, now);

      if (isCompleted) {
        finalizadasCount++;
        const dur=completionDuration(t);
        if(dur!==null){totalCompletedDurationMs+=dur;completedItemsCount++;}
      } else if (isOperationallyActive(t,stages)) {
        // Após a aprovação o processo continua em andamento, porém sem SLA.
        emAndamentoCount++;
        pendentesCount += pendingsWithSavedReview(t,stages).filter((p) => p.status === 'pendente' || p.status === 'em_andamento').length;
        if (slaActive && sla.isOverdue) vencidasCount++;
      }
    });

    const avgDuration =
      completedItemsCount > 0 ? formatDuration(totalCompletedDurationMs / completedItemsCount) : 'Não aferido';

    return {
      user,
      total: userTasks.length,
      pendentes: pendentesCount,
      emAndamento: emAndamentoCount,
      vencidas: vencidasCount,
      finalizadas: finalizadasCount,
      avgDuration,
    };
  });


 const archiveCount=archiveNavigationCount(tasks,stages);
 const archiveBuckets=getArchiveNavigationBuckets(tasks,stages);
 const unilateralCount=registered.filter(t=>t.category==='Distrato Unilateral').length;
 const bilateralCount=registered.filter(t=>t.category==='Distrato Bilateral').length;
 const acordoCount=registered.filter(t=>t.category==='Acordo Jurídico').length;
 const expiredInspections=tasks.filter(t=>inspectionState(t,stages,now)==='vencida');
 const pendingInspections=tasks.filter(t=>['ausente','invalida'].includes(inspectionState(t,stages,now)));
 const priorityCounts=Object.fromEntries(['urgente','alta','normal','baixa'].map(p=>[p,0])) as Record<string,number>;
 for(const t of tasks.filter(t=>isOpenPriorityProcess(t,stages)))priorityCounts[resolveProcessPriority(t,stages,now).level]++;
 const stageStats=stages.map(stage=>({stage,count:tasks.filter(t=>t.currentStageId===stage.id).length}));
 const finance=dashboardFinancialTotals(financial,scopes?.financialRange,now);
 return {activeCount,slaCount,pausedCount,totalTasks,emConferenciaCount,emAprovacaoCount,aguardandoPagamentoCount,pagamentoEmAndamentoCount,finalizadosCount,emEtapaFinalCount,canceladosCount,dentroDoPrazo,proximoVencimento,vencendo,vencidos,vencidos24h,vencidos48h,responsibleStats,archiveCount,archivePending:archiveBuckets.pending.length,archiveSent:archiveBuckets.sent.length,unilateralCount,bilateralCount,acordoCount,expiredInspections,pendingInspections,priorityCounts,stageStats,finance,missingStage:tasks.filter(t=>matchesDashboardStage(t,stages,'__sem_etapa',now)).length,reworkCount:tasks.filter(hasRepeatedStage).length,historicalOverdue:tasks.filter(t=>t.isOverdueEver).length};
}
export function dashboardIndicatorRows(s:ReturnType<typeof dashboardSnapshot>):[string,string][]{
 return [
 ['Processos cadastrados',s.totalTasks],['Em andamento',s.activeCount],['Em etapa final',s.emEtapaFinalCount],['Ativos sem SLA em curso',Math.max(0,s.activeCount-s.slaCount)],
 ['Etapa não localizada',s.missingStage],['Em Conferência',s.emConferenciaCount],['Aprovação',s.emAprovacaoCount],['Controle de Pagamento',s.aguardandoPagamentoCount],['Em Pagamento',s.pagamentoEmAndamentoCount],['Finalizados (aba)',s.finalizadosCount],['Arquivo',s.archiveCount],['Arquivo - pendentes de envio',s.archivePending],['Arquivo - enviados',s.archiveSent],['Cancelados',s.canceladosCount],
 ['SLA em curso',s.slaCount],['Dentro do prazo',s.dentroDoPrazo],['Próximo do vencimento',s.proximoVencimento],['Vencendo',s.vencendo],['Vencidos',s.vencidos],['Vencidos há 24h ou mais',s.vencidos24h],['Vencidos há 48h ou mais',s.vencidos48h],['SLA pausado',s.pausedCount],['Histórico com atraso',s.historicalOverdue],['Vistorias vencidas',s.expiredInspections.length],['Vistorias pendentes',s.pendingInspections.length],['Processos com retrabalho',s.reworkCount],
 ].map(([k,v])=>[String(k),String(v)] as [string,string]).concat([['Saúde dos prazos',s.slaCount?Math.round(100*(s.slaCount-s.vencidos)/s.slaCount)+'%':'Sem amostra']]);
}
export function dashboardMoneyRows(s:ReturnType<typeof dashboardSnapshot>):string[][]{
 const f=s.finance;
 return ([['Total Acordos Judiciais',f.agreements],['Restituição Líquida (Distratos)',f.refunds],['IPTU administrativo calculado',f.iptu],['IPTU retido em acordos',f.withheld],['Custas administrativas',f.costs],['Honorários registrados',f.lawyer],['Pagamento registrado pendente',f.planned],['Pagamento registrado com comprovação',f.paid]] as const).map(([label,m])=>[label,m.samples?formatBRL(m.cents/100):'Sem registros',String(m.samples)]);
}
export function dashboardProcessSla(task:ProcessTask,stages:Stage[],now:Date){
 const bucket=dashboardSlaBucket(task,stages,now),sla=calculateProcessSLA(task,stages,now);
 return {bucket,label:bucket==='sem_sla'?'Sem SLA':bucket==='pausado'?'Pausado':sla.statusLabel,delayHours:bucket==='prazo_vencido'?Math.round(sla.delayMs/3600000):0,delayText:bucket==='prazo_vencido'?('+'+sla.formattedDelay):task.isOverdueEver?'Histórico gravado':'—'};
}
