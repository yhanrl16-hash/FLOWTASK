import {inspectionDeadlineApplies} from '../utils/processCompletion';
import React from 'react';
import {
  Clock,
  AlertTriangle,
  CheckCircle2,
  AlertOctagon,
  TrendingUp,
  Users,
  Layers,
  ArrowRight,
  ShieldAlert,
  Flame,
  Hourglass,
  Gavel,
  FileText,
  Camera,
  DollarSign,
  Calculator,
  Building,
} from 'lucide-react';
import { ProcessTask, Stage, User } from '../types';
import { calculateSLA, formatDuration, isTaskClosed, isTaskCompletedOrFinal, isTaskCanceled } from '../utils/sla';
import { Plus, FileSpreadsheet, RotateCcw } from 'lucide-react';
import {
  validateInspectionPhotoDate,
  formatBRL,
} from '../utils/processCalculations';

interface DashboardViewProps {
  tasks: ProcessTask[];
  stages: Stage[];
  users: User[];
  now: Date;
  onOpenTask: (task: ProcessTask) => void;
  onNavigateToFilter: (filterType: string, value: string) => void;
  onOpenNewTask?: () => void;
  onOpenGoogleSheets?: () => void;
  onRestoreMockTasks?: () => void;
}

export const DashboardView: React.FC<DashboardViewProps> = ({
  tasks,
  stages,
  users,
  now,
  onOpenTask,
  onNavigateToFilter,
  onOpenNewTask,
  onOpenGoogleSheets,
  onRestoreMockTasks,
}) => {
  const totalTasks = tasks.length;
  const emConferenciaCount = tasks.filter((t) => t.currentStageId === 'stage-2').length;
  const emAprovacaoCount = tasks.filter((t) => {
    const st = stages.find((s) => s.id === t.currentStageId);
    return Boolean(st?.isApprovalStage || ['stage-5', 'stage-6'].includes(t.currentStageId));
  }).length;
  const aguardandoPagamentoCount = tasks.filter((t) => {
    const st = stages.find((s) => s.id === t.currentStageId);
    return Boolean(st?.isPaymentStage || t.currentStageId === 'stage-8');
  }).length;
  const pagamentoEmAndamentoCount = tasks.filter((t) => t.currentStageId === 'stage-9').length;
  const finalizadosCount = tasks.filter((t) => isTaskCompletedOrFinal(t.currentStageId, stages)).length;
  const canceladosCount = tasks.filter((t) => isTaskCanceled(t.currentStageId, stages)).length;

  let dentroDoPrazo = 0;
  let proximoVencimento = 0;
  let vencendo = 0;
  let vencidos = 0;
  let vencidos24h = 0;
  let vencidos48h = 0;

  tasks.forEach((t) => {
    const isCompleted = isTaskClosed(t.currentStageId, stages);
    if (isCompleted) return;

    const sla = calculateSLA(t.currentStageStartedAt, now);
    if (sla.isOverdue) {
      vencidos++;
      if (sla.delayMs >= 24 * 60 * 60 * 1000) vencidos24h++;
      if (sla.delayMs >= 48 * 60 * 60 * 1000) vencidos48h++;
    } else if (sla.remainingMs < 4 * 60 * 60 * 1000) {
      vencendo++;
    } else if (sla.remainingMs < 12 * 60 * 60 * 1000) {
      proximoVencimento++;
    } else {
      dentroDoPrazo++;
    }
  });

  const responsibleStats = users.map((user) => {
    const userTasks = tasks.filter(
      (t) => t.currentAssignee.toLowerCase() === user.name.toLowerCase()
    );

    let pendentesCount = 0;
    let emAndamentoCount = 0;
    let vencidasCount = 0;
    let finalizadasCount = 0;
    let totalCompletedDurationMs = 0;
    let completedItemsCount = 0;

    userTasks.forEach((t) => {
      const isCompleted = isTaskCompletedOrFinal(t.currentStageId, stages);
      const isCanceled = isTaskCanceled(t.currentStageId, stages);
      const sla = calculateSLA(t.currentStageStartedAt, now);

      if (isCompleted) {
        finalizadasCount++;
        if(!t.completionRegistration){
        const dur = Math.max(0, new Date(t.currentStageStartedAt).getTime() - new Date(t.openedAt).getTime());
        totalCompletedDurationMs += dur;
        completedItemsCount++;
        }
      } else if (isCanceled) {
        // canceled
      } else {
        emAndamentoCount++;
        pendentesCount += t.pendings.filter((p) => p.status === 'pendente' || p.status === 'em_andamento').length;
        if (sla.isOverdue) {
          vencidasCount++;
        }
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

  const urgentTasks = tasks
    .filter((t) => {
      const isCompleted = isTaskClosed(t.currentStageId, stages);
      if (isCompleted) return false;
      const sla = calculateSLA(t.currentStageStartedAt, now);
      return sla.isOverdue || sla.remainingMs < 4 * 60 * 60 * 1000;
    })
    .sort((a, b) => {
      const slaA = calculateSLA(a.currentStageStartedAt, now);
      const slaB = calculateSLA(b.currentStageStartedAt, now);
      return slaA.remainingMs - slaB.remainingMs;
    });

  const stageStats = stages.map((s) => ({
    stage: s,
    count: tasks.filter((t) => t.currentStageId === s.id).length,
  }));

  // Categorias Obrigatórias (Distrato Unilateral, Distrato Bilateral, Acordo Jurídico)
  const unilateralCount = tasks.filter((t) => t.category === 'Distrato Unilateral').length;
  const bilateralCount = tasks.filter((t) => t.category === 'Distrato Bilateral').length;
  const acordoCount = tasks.filter((t) => t.category === 'Acordo Jurídico').length;

  // Vistorias com mais de 30 dias (Vencidas)
  const expiredInspections = tasks.filter((t) => {
    if (!inspectionDeadlineApplies(t,stages)||!t.adminCancellationData?.inspectionPhotoDate) return false;
    const v = validateInspectionPhotoDate(t.adminCancellationData.inspectionPhotoDate, now);
    return v.isExpired;
  });

  // Totais Financeiros dos Acordos e Distratos
  const totalValorAcordos = tasks.reduce((acc, t) => acc + (t.agreementData?.agreementAmount || 0), 0);
  const totalRestituicaoDistrato = tasks.reduce((acc, t) => acc + (t.distratoData?.totalToReceive || 0), 0);
  const totalIptuRetido = tasks.reduce(
    (acc, t) =>
      acc +
      (t.agreementData?.iptuWithheldAmount || 0) +
      (t.adminCancellationData?.iptuPendingAmount || 0),
    0
  );

  return (
    <div className="ft-ember-dashboard space-y-6 pb-12">
      <header className="ft-ember-hero">
        <div className="ft-ember-intro">
          <span className="ft-ember-kicker">FLOWTASK / PAINEL GERAL</span>
          <h1>Visão geral dos processos</h1>
          <p>Acompanhe tarefas, prazos, aprovações e resultados registrados no sistema.</p>
          <div className="ft-ember-hero-actions">
            {onOpenNewTask && <button type="button" onClick={onOpenNewTask} className="ft-ember-primary">Criar processo <ArrowRight className="h-4 w-4"/></button>}
            <span>Atualização: {now.toLocaleTimeString('pt-BR',{hour:'2-digit',minute:'2-digit'})}</span>
          </div>
        </div>
        <div className="ft-ember-header-stats">
          <div><span>Total de processos</span><strong>{totalTasks}</strong><small>Cadastrados na base</small></div>
          <div><span>Processos ativos</span><strong>{Math.max(0,totalTasks-finalizadosCount-canceladosCount)}</strong><small>Em andamento</small></div>
          <div><span>Finalizados</span><strong>{finalizadosCount}</strong><small>Concluídos</small></div>
        </div>
      </header>
      <div className="ft-ember-feature-grid">
        <section className="ft-ember-gauge-card">
          <div className="ft-ember-section-title"><span>Indicador de prazo (SLA)</span><Clock className="h-5 w-5"/></div>
          <div className="ft-ember-gauge-wrap">
            <svg viewBox="0 0 240 150" role="img" aria-label={`Processos ativos sem vencimento: ${Math.max(0, dentroDoPrazo + proximoVencimento + vencendo)} de ${Math.max(0,totalTasks-finalizadosCount-canceladosCount)}`}>
              <path d="M 30 127 A 90 90 0 0 1 210 127" fill="none" stroke="#eff0f2" strokeWidth="29" strokeLinecap="round"/>
              <path d="M 30 127 A 90 90 0 0 1 210 127" fill="none" stroke="#fb8246" strokeWidth="29" strokeLinecap="round" pathLength="100" strokeDasharray={`${Math.max(0,totalTasks-finalizadosCount-canceladosCount)>0?Math.round(100*(dentroDoPrazo+proximoVencimento+vencendo)/Math.max(1,totalTasks-finalizadosCount-canceladosCount)):0} 100`}/>
              <text x="120" y="104" fill="#15151b" textAnchor="middle" fontSize="37" fontWeight="750">{Math.max(0,totalTasks-finalizadosCount-canceladosCount)>0?Math.round(100*(dentroDoPrazo+proximoVencimento+vencendo)/Math.max(1,totalTasks-finalizadosCount-canceladosCount)):0}%</text>
              <text x="120" y="125" fill="#8e8991" textAnchor="middle" fontSize="12">dentro do SLA</text>
            </svg>
          </div>
          <div className="ft-ember-gauge-details"><span><i className="ft-ember-dot-orange"/> {dentroDoPrazo} com mais de 12h</span><span>{vencidos} vencidos</span></div>
        </section>
        <section className="ft-ember-accent-card">
          <span>Controle de Pagamento &amp; Liquidação</span>
          <strong>{aguardandoPagamentoCount+pagamentoEmAndamentoCount}</strong>
          <p>Processos aguardando ou em pagamento</p>
          <div className="ft-ember-accent-shape" aria-hidden="true">↗</div>
        </section>
        <section className="ft-ember-mini-card">
          <div className="ft-ember-section-title">Aguardando aprovação <CheckCircle2 className="h-5 w-5"/></div>
          <strong>{emAprovacaoCount}</strong>
          <p>Processos nesta fase</p>
          <div className="ft-ember-mini-art" aria-hidden="true"><span/><span/><span/></div>
        </section>
        <section className="ft-ember-mini-card ft-ember-breakdown">
          <div className="ft-ember-section-title">Situação do fluxo <Layers className="h-5 w-5"/></div>
          <div><span>Em conferência</span><strong>{emConferenciaCount}</strong></div>
          <div><span>Prazos vencidos</span><strong>{vencidos}</strong></div>
          <div><span>Cancelados</span><strong>{canceladosCount}</strong></div>
        </section>
      </div>
      {totalTasks === 0 && (
        <div className="bg-gradient-to-r from-emerald-50 via-teal-50 to-indigo-50 border-2 border-emerald-300/80 rounded-2xl p-6 sm:p-8 shadow-sm">
          <div className="max-w-3xl">
            <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold bg-emerald-100 text-emerald-800 border border-emerald-200 mb-3">
              <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
              Base Pronta para Início do Zero
            </div>
            <h2 className="text-xl sm:text-2xl font-black text-slate-900 tracking-tight">
              Comece a cadastrar suas informações do zero
            </h2>
            <p className="text-sm text-slate-600 mt-2 leading-relaxed">
              Você está com uma base limpa (0 tarefas). Você pode cadastrar manualmente seu primeiro processo com todas as informações requeridas ou vincular a uma planilha do <strong>Google Sheets</strong> para sincronização em tempo real.
            </p>

            <div className="mt-5 flex flex-wrap items-center gap-3">
              {onOpenNewTask && (
                <button
                  type="button"
                  onClick={onOpenNewTask}
                  className="flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-bold bg-indigo-600 hover:bg-indigo-700 text-white shadow-md transition active:scale-95 cursor-pointer"
                >
                  <Plus className="w-4 h-4" />
                  Cadastrar Primeiro Processo
                </button>
              )}

              {onOpenGoogleSheets && (
                <button
                  type="button"
                  onClick={onOpenGoogleSheets}
                  className="flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-bold bg-emerald-600 hover:bg-emerald-700 text-white shadow-md transition active:scale-95 cursor-pointer"
                >
                  <FileSpreadsheet className="w-4 h-4" />
                  Vincular / Criar Planilha no Google Sheets
                </button>
              )}

              {onRestoreMockTasks && (
                <button
                  type="button"
                  onClick={onRestoreMockTasks}
                  className="flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl text-xs font-semibold bg-white hover:bg-slate-100 text-slate-700 border border-slate-300 shadow-2xs transition cursor-pointer"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  Carregar Dados de Demonstração
                </button>
              )}
            </div>
          </div>
        </div>
      )}

      {/* ALERTA DE VISTORIAS VENCIDAS (>= 30 DIAS) */}
      {expiredInspections.length > 0 && (
        <div className="bg-gradient-to-r from-red-600 via-rose-700 to-red-800 text-white rounded-2xl p-4 sm:p-5 shadow-lg border border-red-500 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="p-2.5 bg-white/20 rounded-xl backdrop-blur-xs shrink-0">
              <AlertOctagon className="w-6 h-6 text-white animate-pulse" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span className="text-[11px] font-black uppercase tracking-wider bg-white text-red-800 px-2 py-0.5 rounded">
                  ATENÇÃO OPERACIONAL
                </span>
                <span className="text-xs text-red-100 font-semibold">
                  Prazo de Validade Expirado (&ge; 30 dias)
                </span>
              </div>
              <h3 className="text-base font-black mt-0.5">
                {expiredInspections.length} Processo(s) com Vistoria Vencida
              </h3>
              <p className="text-xs text-red-100 mt-0.5">
                Fotos de vistoria têm validade máxima de 30 dias. Conforme regra do sistema, nova vistoria técnica in loco deve ser realizada antes de prosseguir com distrato unilateral/bilateral.
              </p>
            </div>
          </div>
          <button
            onClick={() => onNavigateToFilter('category', 'Distrato Unilateral')}
            className="px-4 py-2 bg-white hover:bg-red-50 text-red-800 font-black text-xs rounded-xl shadow-md transition active:scale-95 shrink-0 cursor-pointer"
          >
            Filtrar Processos Afetados
          </button>
        </div>
      )}

      {/* PAINEL DE CATEGORIAS E VALORES FINANCEIROS */}
      <div className="bg-white border border-slate-200 rounded-2xl p-5 shadow-xs space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-slate-100 pb-3">
          <div>
            <h2 className="text-sm font-bold text-slate-800 uppercase tracking-wider flex items-center gap-2">
              <Building className="w-4 h-4 text-indigo-600" />
              Categorias Obrigatórias de Processo & Indicadores Financeiros
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Classificação por Distrato Unilateral, Bilateral ou Acordo Jurídico com cálculo consolidado.
            </p>
          </div>
          <span className="text-xs text-indigo-700 bg-indigo-50 border border-indigo-200 px-2.5 py-1 rounded-lg font-bold">
            3 Categorias Regulamentadas
          </span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          {/* Distrato Unilateral */}
          <div
            onClick={() => onNavigateToFilter('category', 'Distrato Unilateral')}
            className="p-4 rounded-xl border border-amber-200 bg-gradient-to-br from-amber-50/70 to-orange-50/40 hover:border-amber-400 hover:shadow-md transition cursor-pointer group"
          >
            <div className="flex items-center justify-between text-xs mb-1">
              <span className="font-bold text-amber-800 flex items-center gap-1.5">
                <Camera className="w-4 h-4 text-amber-600" />
                Distrato Unilateral
              </span>
              <span className="text-[10px] uppercase font-bold px-1.5 py-0.2 rounded bg-amber-200 text-amber-900">
                Cartório & Vistoria
              </span>
            </div>
            <div className="text-2xl font-black text-amber-900 mt-1">{unilateralCount}</div>
            <div className="text-[11px] text-amber-700 mt-1 flex items-center justify-between">
              <span>Cancelamento Administrativo</span>
              <span className="font-bold group-hover:translate-x-1 transition">&rarr;</span>
            </div>
          </div>

          {/* Distrato Bilateral */}
          <div
            onClick={() => onNavigateToFilter('category', 'Distrato Bilateral')}
            className="p-4 rounded-xl border border-emerald-200 bg-gradient-to-br from-emerald-50/70 to-teal-50/40 hover:border-emerald-400 hover:shadow-md transition cursor-pointer group"
          >
            <div className="flex items-center justify-between text-xs mb-1">
              <span className="font-bold text-emerald-800 flex items-center gap-1.5">
                <FileText className="w-4 h-4 text-emerald-600" />
                Distrato Bilateral
              </span>
              <span className="text-[10px] uppercase font-bold px-1.5 py-0.2 rounded bg-emerald-200 text-emerald-900">
                Consensual
              </span>
            </div>
            <div className="text-2xl font-black text-emerald-900 mt-1">{bilateralCount}</div>
            <div className="text-[11px] text-emerald-700 mt-1 flex items-center justify-between">
              <span>Restituição c/ Retenção</span>
              <span className="font-bold group-hover:translate-x-1 transition">&rarr;</span>
            </div>
          </div>

          {/* Acordo Jurídico */}
          <div
            onClick={() => onNavigateToFilter('category', 'Acordo Jurídico')}
            className="p-4 rounded-xl border border-blue-200 bg-gradient-to-br from-blue-50/70 to-indigo-50/40 hover:border-blue-400 hover:shadow-md transition cursor-pointer group"
          >
            <div className="flex items-center justify-between text-xs mb-1">
              <span className="font-bold text-blue-800 flex items-center gap-1.5">
                <Gavel className="w-4 h-4 text-blue-600" />
                Acordo Jurídico
              </span>
              <span className="text-[10px] uppercase font-bold px-1.5 py-0.2 rounded bg-blue-200 text-blue-900">
                Judicial
              </span>
            </div>
            <div className="text-2xl font-black text-blue-900 mt-1">{acordoCount}</div>
            <div className="text-[11px] text-blue-700 mt-1 flex items-center justify-between">
              <span>Parcelas & Honorários</span>
              <span className="font-bold group-hover:translate-x-1 transition">&rarr;</span>
            </div>
          </div>
        </div>

        {/* Resumo Financeiro Consolidado */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-1">
          <div className="bg-slate-50 border border-slate-200 p-3 rounded-xl">
            <span className="text-[10px] font-bold uppercase text-slate-500 block">Total Acordos Judiciais</span>
            <strong className="text-sm font-mono text-blue-800 font-extrabold">{formatBRL(totalValorAcordos)}</strong>
            <span className="text-[10px] text-slate-400 block mt-0.5">Valor bruto acordado</span>
          </div>
          <div className="bg-slate-50 border border-slate-200 p-3 rounded-xl">
            <span className="text-[10px] font-bold uppercase text-slate-500 block">Restituição Líquida (Distratos)</span>
            <strong className="text-sm font-mono text-emerald-800 font-extrabold">{formatBRL(totalRestituicaoDistrato)}</strong>
            <span className="text-[10px] text-slate-400 block mt-0.5">Total a restituir pós-retenção</span>
          </div>
          <div className="bg-slate-50 border border-slate-200 p-3 rounded-xl">
            <span className="text-[10px] font-bold uppercase text-slate-500 block">IPTU Retido / Proporcional</span>
            <strong className="text-sm font-mono text-amber-800 font-extrabold">{formatBRL(totalIptuRetido)}</strong>
            <span className="text-[10px] text-slate-400 block mt-0.5">Retenções e IPTU proporcional</span>
          </div>
        </div>
      </div>

      <div>
        <div className="flex items-center justify-between mb-3">
          <h2 className="text-sm font-bold text-slate-800 uppercase tracking-wider flex items-center gap-2">
            <Clock className="w-4 h-4 text-indigo-600" />
            Controle de SLA (48 Horas por Etapa)
          </h2>
          <span className="text-xs text-slate-500">
            Contagem regressiva ininterrupta
          </span>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
          <div
            onClick={() => onNavigateToFilter('sla', 'dentro_do_prazo')}
            className="bg-white border border-emerald-200 rounded-xl p-3.5 shadow-xs hover:border-emerald-400 hover:shadow-md transition cursor-pointer"
          >
            <div className="flex items-center justify-between text-xs text-emerald-700 font-semibold mb-1">
              <span>No Prazo (&gt;12h)</span>
              <CheckCircle2 className="w-4 h-4 text-emerald-600" />
            </div>
            <div className="text-2xl font-black text-emerald-800">{dentroDoPrazo}</div>
            <div className="text-[11px] text-emerald-600 font-medium mt-1">Operando normal</div>
          </div>

          <div
            onClick={() => onNavigateToFilter('sla', 'proximo_do_vencimento')}
            className="bg-white border border-amber-200 rounded-xl p-3.5 shadow-xs hover:border-amber-400 hover:shadow-md transition cursor-pointer"
          >
            <div className="flex items-center justify-between text-xs text-amber-700 font-semibold mb-1">
              <span>Atenção (&lt;12h)</span>
              <Hourglass className="w-4 h-4 text-amber-600" />
            </div>
            <div className="text-2xl font-black text-amber-800">{proximoVencimento}</div>
            <div className="text-[11px] text-amber-600 font-medium mt-1">Requer agilidade</div>
          </div>

          <div
            onClick={() => onNavigateToFilter('sla', 'vencendo')}
            className="bg-white border border-orange-200 rounded-xl p-3.5 shadow-xs hover:border-orange-400 hover:shadow-md transition cursor-pointer bg-orange-50/20"
          >
            <div className="flex items-center justify-between text-xs text-orange-700 font-bold mb-1">
              <span>Vencendo (&lt;4h)</span>
              <Flame className="w-4 h-4 text-orange-600 animate-bounce" />
            </div>
            <div className="text-2xl font-black text-orange-800">{vencendo}</div>
            <div className="text-[11px] text-orange-600 font-semibold mt-1">Ação imediata</div>
          </div>

          <div
            onClick={() => onNavigateToFilter('sla', 'prazo_vencido')}
            className="bg-rose-50/70 border border-rose-300 rounded-xl p-3.5 shadow-xs hover:border-rose-500 hover:shadow-md transition cursor-pointer"
          >
            <div className="flex items-center justify-between text-xs text-rose-800 font-black mb-1">
              <span>VENCIDOS</span>
              <AlertOctagon className="w-4 h-4 text-rose-600 animate-pulse" />
            </div>
            <div className="text-2xl font-black text-rose-700">{vencidos}</div>
            <div className="text-[11px] text-rose-600 font-bold mt-1">SLA ultrapassado</div>
          </div>

          <div
            onClick={() => onNavigateToFilter('sla', 'vencidos_24h')}
            className="bg-rose-100/60 border border-rose-400 rounded-xl p-3.5 shadow-xs hover:border-rose-600 hover:shadow-md transition cursor-pointer"
          >
            <div className="flex items-center justify-between text-xs text-rose-900 font-bold mb-1">
              <span>Atraso &gt; 24h</span>
              <AlertTriangle className="w-4 h-4 text-rose-700" />
            </div>
            <div className="text-2xl font-black text-rose-900">{vencidos24h}</div>
            <div className="text-[11px] text-rose-700 font-medium mt-1">Alerta crítico</div>
          </div>

          <div
            onClick={() => onNavigateToFilter('sla', 'vencidos_48h')}
            className="bg-red-900 text-white border border-red-700 rounded-xl p-3.5 shadow-md hover:bg-red-800 transition cursor-pointer"
          >
            <div className="flex items-center justify-between text-xs text-red-200 font-bold mb-1">
              <span>Atraso &gt; 48h</span>
              <ShieldAlert className="w-4 h-4 text-red-300" />
            </div>
            <div className="text-2xl font-black text-white">{vencidos48h}</div>
            <div className="text-[11px] text-red-200 font-medium mt-1">Escalar gerência</div>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-7 gap-3">
        <div
          onClick={() => onNavigateToFilter('all', '')}
          className="bg-white border border-slate-200 rounded-xl p-3.5 shadow-xs cursor-pointer hover:border-indigo-400 transition"
        >
          <div className="text-xs text-slate-500 font-medium">Total Geral</div>
          <div className="text-xl font-bold text-slate-800 mt-1">{totalTasks}</div>
          <div className="text-[10px] text-slate-400 mt-0.5">Processos cadastrados</div>
        </div>

        <div
          onClick={() => onNavigateToFilter('stage', 'stage-2')}
          className="bg-white border border-blue-200 rounded-xl p-3.5 shadow-xs cursor-pointer hover:border-blue-400 transition"
        >
          <div className="text-xs text-blue-700 font-medium">Em Conferência</div>
          <div className="text-xl font-bold text-blue-800 mt-1">{emConferenciaCount}</div>
          <div className="text-[10px] text-blue-600/70 mt-0.5">Análise técnica</div>
        </div>

        <div
          onClick={() => onNavigateToFilter('stage', 'stage-5')}
          className="bg-white border border-purple-200 rounded-xl p-3.5 shadow-xs cursor-pointer hover:border-purple-400 transition"
        >
          <div className="text-xs text-purple-700 font-medium">Em Aprovação</div>
          <div className="text-xl font-bold text-purple-800 mt-1">{emAprovacaoCount}</div>
          <div className="text-[10px] text-purple-600/70 mt-0.5">Aguardando parecer</div>
        </div>

        <div
          onClick={() => onNavigateToFilter('stage', 'stage-8')}
          className="bg-white border border-sky-200 rounded-xl p-3.5 shadow-xs cursor-pointer hover:border-sky-400 transition"
        >
          <div className="text-xs text-sky-700 font-medium">Ag. Pagamento</div>
          <div className="text-xl font-bold text-sky-800 mt-1">{aguardandoPagamentoCount}</div>
          <div className="text-[10px] text-sky-600/70 mt-0.5">Boleto / PIX / TED</div>
        </div>

        <div
          onClick={() => onNavigateToFilter('stage', 'stage-9')}
          className="bg-white border border-sky-300 rounded-xl p-3.5 shadow-xs cursor-pointer hover:border-sky-500 transition"
        >
          <div className="text-xs text-sky-800 font-medium">Em Pagamento</div>
          <div className="text-xl font-bold text-sky-900 mt-1">{pagamentoEmAndamentoCount}</div>
          <div className="text-[10px] text-sky-600 mt-0.5">Remessa bancária</div>
        </div>

        <div
          onClick={() => onNavigateToFilter('stage', 'stage-11')}
          className="bg-white border border-emerald-200 rounded-xl p-3.5 shadow-xs cursor-pointer hover:border-emerald-400 transition"
        >
          <div className="text-xs text-emerald-700 font-medium">Finalizados</div>
          <div className="text-xl font-bold text-emerald-800 mt-1">{finalizadosCount}</div>
          <div className="text-[10px] text-emerald-600/70 mt-0.5">Concluídos com sucesso</div>
        </div>

        <div
          onClick={() => onNavigateToFilter('stage', 'stage-12')}
          className="bg-white border border-slate-300 rounded-xl p-3.5 shadow-xs cursor-pointer hover:border-slate-400 transition"
        >
          <div className="text-xs text-slate-600 font-medium">Cancelados</div>
          <div className="text-xl font-bold text-slate-700 mt-1">{canceladosCount}</div>
          <div className="text-[10px] text-slate-500 mt-0.5">Encerrados</div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 bg-white border border-slate-200 rounded-2xl shadow-xs p-5">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h3 className="text-base font-bold text-slate-800 flex items-center gap-2">
                <AlertTriangle className="w-5 h-5 text-rose-600" />
                Processos que Exigem Atenção Imediata
              </h3>
              <p className="text-xs text-slate-500 mt-0.5">
                Processos com prazo de 48h vencido ou com menos de 4 horas para expirar.
              </p>
            </div>
            <span className="text-xs font-bold px-2.5 py-1 rounded-full bg-rose-100 text-rose-800">
              {urgentTasks.length} crítico(s)
            </span>
          </div>

          {urgentTasks.length === 0 ? (
            <div className="p-8 text-center bg-slate-50 rounded-xl border border-dashed border-slate-200">
              <CheckCircle2 className="w-10 h-10 text-emerald-500 mx-auto mb-2" />
              <p className="text-sm font-semibold text-slate-700">Tudo em dia!</p>
              <p className="text-xs text-slate-500">Nenhum processo com SLA vencido ou prestes a vencer.</p>
            </div>
          ) : (
            <div className="divide-y divide-slate-100">
              {urgentTasks.map((t) => {
                const sla = calculateSLA(t.currentStageStartedAt, now);
                const currentStage = stages.find((s) => s.id === t.currentStageId);
                return (
                  <div
                    key={t.id}
                    className="py-3.5 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 hover:bg-slate-50/80 px-2 rounded-lg transition"
                  >
                    <div className="space-y-1">
                      <div className="flex items-center gap-2">
                        <span className="font-mono text-xs font-bold text-indigo-700 bg-indigo-50 px-2 py-0.5 rounded border border-indigo-200">
                          {t.processNumber}
                        </span>
                        <span className="text-xs font-bold text-slate-900">{t.taskName}</span>
                        <span
                          className={`text-[10px] font-bold px-2 py-0.5 rounded border ${
                            t.priority === 'urgente'
                              ? 'bg-red-100 text-red-800 border-red-300'
                              : 'bg-amber-100 text-amber-800 border-amber-300'
                          }`}
                        >
                          {t.priority.toUpperCase()}
                        </span>
                      </div>
                      <div className="text-xs text-slate-500 flex flex-wrap items-center gap-x-3 gap-y-1">
                        <span><strong>Cliente:</strong> {t.clientName}</span>
                        <span><strong>Empreendimento:</strong> {t.enterprise} ({t.quadra}/{t.lote})</span>
                        <span><strong>Responsável:</strong> {t.currentAssignee}</span>
                        <span className="text-indigo-600 font-medium">Etapa: {currentStage?.name}</span>
                      </div>
                    </div>

                    <div className="flex items-center gap-3 shrink-0 self-end sm:self-center">
                      <div className="text-right">
                        <span className={`inline-block text-xs font-bold px-2.5 py-1 rounded-md border ${sla.badgeClass}`}>
                          {sla.isOverdue ? `PRAZO VENCIDO (${sla.formattedDelay})` : sla.formattedRemaining}
                        </span>
                        <div className="text-[10px] text-slate-400 mt-0.5">
                          Iniciado em: {new Date(t.currentStageStartedAt).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })}
                        </div>
                      </div>
                      <button
                        onClick={() => onOpenTask(t)}
                        className="p-2 text-indigo-600 hover:text-indigo-800 hover:bg-indigo-50 rounded-lg transition cursor-pointer"
                        title="Abrir processo"
                      >
                        <ArrowRight className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        <div className="bg-white border border-slate-200 rounded-2xl shadow-xs p-5 flex flex-col justify-between">
          <div>
            <h3 className="text-base font-bold text-slate-800 flex items-center gap-2 mb-1">
              <Layers className="w-5 h-5 text-indigo-600" />
              Volume por Etapa
            </h3>
            <p className="text-xs text-slate-500 mb-4">
              Distribuição quantitativa em tempo real.
            </p>

            <div className="space-y-2.5 max-h-[360px] overflow-y-auto pr-1">
              {stageStats.map(({ stage, count }) => {
                const percent = totalTasks > 0 ? Math.round((count / totalTasks) * 100) : 0;
                return (
                  <div
                    key={stage.id}
                    onClick={() => onNavigateToFilter('stage', stage.id)}
                    className="p-2 rounded-lg hover:bg-slate-50 cursor-pointer transition"
                  >
                    <div className="flex items-center justify-between text-xs mb-1">
                      <span className="font-semibold text-slate-700 truncate max-w-[170px]">
                        {stage.order}. {stage.name}
                      </span>
                      <span className="font-mono font-bold text-slate-900">
                        {count} <span className="text-[10px] text-slate-400 font-normal">({percent}%)</span>
                      </span>
                    </div>
                    <div className="w-full h-2 bg-slate-100 rounded-full overflow-hidden">
                      <div
                        className="h-full rounded-full transition-all duration-500"
                        style={{
                          width: `${percent}%`,
                          backgroundColor: stage.color || '#4f46e5',
                        }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </div>

      <div className="bg-white border border-slate-200 rounded-2xl shadow-xs p-5 overflow-hidden">
        <div className="flex items-center justify-between mb-4">
          <div>
            <h3 className="text-base font-bold text-slate-800 flex items-center gap-2">
              <Users className="w-5 h-5 text-indigo-600" />
              Acompanhamento de Produtividade por Responsável
            </h3>
            <p className="text-xs text-slate-500 mt-0.5">
              Quantitativo de processos atribuídos, pendências ativas, atrasos e tempo médio de conclusão.
            </p>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs border-collapse">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50/80 text-slate-600 font-bold uppercase tracking-wider text-[11px]">
                <th className="py-3 px-4">Responsável</th>
                <th className="py-3 px-4">Departamento</th>
                <th className="py-3 px-4 text-center">Pendentes</th>
                <th className="py-3 px-4 text-center">Em Andamento</th>
                <th className="py-3 px-4 text-center">Vencidas</th>
                <th className="py-3 px-4 text-center">Finalizadas</th>
                <th className="py-3 px-4 text-center">Tempo Médio</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {responsibleStats.map((stat) => (
                <tr
                  key={stat.user.id}
                  className="hover:bg-slate-50 transition"
                >
                  <td className="py-3 px-4">
                    <div className="flex items-center gap-2.5">
                      <img
                        src={stat.user.avatar}
                        alt={stat.user.name}
                        className="w-7 h-7 rounded-full object-cover ring-1 ring-slate-200"
                      />
                      <div>
                        <div className="font-bold text-slate-900">{stat.user.name}</div>
                        <div className="text-[10px] text-slate-400">{stat.user.role}</div>
                      </div>
                    </div>
                  </td>
                  <td className="py-3 px-4 text-slate-600 font-medium">
                    {stat.user.department}
                  </td>
                  <td className="py-3 px-4 text-center">
                    <span
                      className={`inline-block px-2 py-0.5 rounded-full font-bold text-xs ${
                        stat.pendentes > 0 ? 'bg-amber-100 text-amber-800' : 'text-slate-400'
                      }`}
                    >
                      {stat.pendentes}
                    </span>
                  </td>
                  <td className="py-3 px-4 text-center font-bold text-slate-700">
                    {stat.emAndamento}
                  </td>
                  <td className="py-3 px-4 text-center">
                    <span
                      className={`inline-block px-2.5 py-0.5 rounded-full font-bold text-xs ${
                        stat.vencidas > 0
                          ? 'bg-rose-100 text-rose-800 border border-rose-300 animate-pulse'
                          : 'text-slate-400'
                      }`}
                    >
                      {stat.vencidas}
                    </span>
                  </td>
                  <td className="py-3 px-4 text-center font-bold text-emerald-700">
                    {stat.finalizadas}
                  </td>
                  <td className="py-3 px-4 text-center text-slate-600 font-mono font-medium">
                    {stat.avgDuration}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
