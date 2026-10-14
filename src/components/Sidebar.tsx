import React from 'react';
import {
  LayoutDashboard,
  Layers,
  UserCheck,
  AlertOctagon,
  CheckSquare,
  CreditCard,
  CheckCircle,
  BarChart3,
  Sliders,
  ShieldAlert,
  Clock,
  FileSpreadsheet,
  Calculator,
  MessageSquare,
  Settings2,
} from 'lucide-react';
import { User, ProcessTask, Stage } from '../types';
import { calculateSLA, isTaskClosed, isTaskCompletedOrFinal } from '../utils/sla';

export type NavView =
  | 'dashboard'
  | 'all_tasks'
  | 'my_tasks'
  | 'overdue'
  | 'approvals'
  | 'payments'
  | 'completed'
  | 'reports'
  | 'rules_config'
  | 'stage_config'
  | 'audit'
  | 'feedback'
  | 'advanced_settings';

interface SidebarProps {
  currentView: NavView;
  onSelectView: (view: NavView) => void;
  currentUser: User;
  tasks: ProcessTask[];
  now: Date;
  stages?: Stage[];
  onOpenGoogleSheets?: () => void;
  linkedSpreadsheetId?: string | null;
}

export const Sidebar: React.FC<SidebarProps> = ({
  currentView,
  onSelectView,
  currentUser,
  tasks,
  now,
  stages = [],
  onOpenGoogleSheets,
  linkedSpreadsheetId,
}) => {
  const allCount = tasks.length;
  const myTasksCount = tasks.filter(
    (t) => t.currentAssignee.toLowerCase() === currentUser.name.toLowerCase()
  ).length;

  const overdueCount = tasks.filter((t) => {
    if (isTaskClosed(t.currentStageId, stages)) return false;
    const sla = calculateSLA(t.currentStageStartedAt, now);
    return sla.isOverdue;
  }).length;

  const approvalsCount = tasks.filter((t) => {
    const st = stages.find((s) => s.id === t.currentStageId);
    return Boolean(st?.isApprovalStage || ['stage-5', 'stage-6'].includes(t.currentStageId));
  }).length;

  const paymentsCount = tasks.filter((t) => {
    const st = stages.find((s) => s.id === t.currentStageId);
    return Boolean(st?.isPaymentStage || ['stage-8', 'stage-9', 'stage-10'].includes(t.currentStageId) || t.hasPayment);
  }).length;

  const completedCount = tasks.filter((t) => isTaskCompletedOrFinal(t.currentStageId, stages)).length;

  const navItems: {
    id: NavView;
    label: string;
    icon: React.ElementType;
    badge?: number;
    badgeVariant?: 'red' | 'amber' | 'blue' | 'gray';
    requiresAdmin?: boolean;
  }[] = [
    {
      id: 'dashboard',
      label: 'Dashboard Geral',
      icon: LayoutDashboard,
    },
    {
      id: 'all_tasks',
      label: 'Todos os Processos',
      icon: Layers,
      badge: allCount,
      badgeVariant: 'gray',
    },
    {
      id: 'my_tasks',
      label: 'Minhas Tarefas',
      icon: UserCheck,
      badge: myTasksCount,
      badgeVariant: 'blue',
    },
    {
      id: 'overdue',
      label: 'Processos Vencidos',
      icon: AlertOctagon,
      badge: overdueCount,
      badgeVariant: 'red',
    },
    {
      id: 'approvals',
      label: 'Aguardando Aprovação',
      icon: CheckSquare,
      badge: approvalsCount,
      badgeVariant: 'amber',
    },
    {
      id: 'payments',
      label: 'Controle de Pagamento',
      icon: CreditCard,
      badge: paymentsCount,
      badgeVariant: 'blue',
    },
    {
      id: 'completed',
      label: 'Finalizados',
      icon: CheckCircle,
      badge: completedCount,
      badgeVariant: 'gray',
    },
    {
      id: 'reports',
      label: 'Relatórios & Métricas',
      icon: BarChart3,
    },
    {
      id: 'rules_config',
      label: 'Regras & Cálculos',
      icon: Calculator,
    },
    {
      id: 'stage_config',
      label: 'Configurar Etapas',
      icon: Sliders,
      requiresAdmin: true,
    },
    {
      id: 'advanced_settings',
      label: 'Configurar Cálculos e Textos',
      icon: Settings2,
    },
    {
      id: 'feedback',
      label: 'Feedback',
      icon: MessageSquare,
    },
    {
      id: 'audit',
      label: 'Auditoria do Sistema',
      icon: ShieldAlert,
    },
  ];

  const getBadgeStyle = (variant?: string) => {
    switch (variant) {
      case 'red':
        return 'bg-rose-500 text-white font-bold animate-pulse';
      case 'amber':
        return 'bg-amber-100 text-amber-800 font-semibold';
      case 'blue':
        return 'bg-indigo-100 text-indigo-700 font-semibold';
      default:
        return 'bg-slate-200 text-slate-700 font-medium';
    }
  };

  return (
    <aside className="w-64 bg-slate-900 border-r border-slate-800 flex flex-col shrink-0 min-h-[calc(100vh-4rem)]">
      <div className="p-4 mx-3 my-3 bg-slate-800/80 rounded-xl border border-slate-700/60">
        <div className="flex items-center gap-3">
          <img
            src={currentUser.avatar}
            alt={currentUser.name}
            className="w-9 h-9 rounded-full object-cover ring-2 ring-indigo-500/50"
          />
          <div className="overflow-hidden">
            <div className="text-xs font-bold text-white truncate">{currentUser.name}</div>
            <div className="text-[11px] text-indigo-400 font-medium truncate">{currentUser.role}</div>
            <div className="text-[10px] text-slate-400 truncate">{currentUser.department}</div>
          </div>
        </div>
      </div>

      <nav className="flex-1 px-3 space-y-1 overflow-y-auto">
        <div className="text-[10px] font-bold text-slate-400 uppercase tracking-wider px-3 py-1">
          Navegação Principal
        </div>
        {navItems.map((item) => {
          const isActive = currentView === item.id;
          const Icon = item.icon;
          return (
            <button
              key={item.id}
              onClick={() => onSelectView(item.id)}
              className={`w-full flex items-center justify-between px-3 py-2.5 rounded-lg text-xs font-semibold transition cursor-pointer ${
                isActive
                  ? 'bg-indigo-600 text-white shadow-sm'
                  : 'text-slate-300 hover:bg-slate-800 hover:text-white'
              }`}
            >
              <div className="flex items-center gap-2.5 truncate">
                <Icon className={`w-4 h-4 shrink-0 ${isActive ? 'text-white' : 'text-slate-400'}`} />
                <span className="truncate">{item.label}</span>
              </div>
              {item.badge !== undefined && item.badge > 0 && (
                <span
                  className={`text-[11px] px-2 py-0.5 rounded-full shrink-0 ${
                    isActive ? 'bg-white/20 text-white' : getBadgeStyle(item.badgeVariant)
                  }`}
                >
                  {item.badge}
                </span>
              )}
            </button>
          );
        })}

        {onOpenGoogleSheets && (
          <div className="pt-2">
            <button
              type="button"
              onClick={onOpenGoogleSheets}
              className="w-full flex items-center justify-between px-3 py-2.5 rounded-lg text-xs font-bold bg-emerald-950/60 hover:bg-emerald-900/80 text-emerald-300 border border-emerald-800/60 transition cursor-pointer"
            >
              <div className="flex items-center gap-2.5 truncate">
                <FileSpreadsheet className="w-4 h-4 text-emerald-400 shrink-0" />
                <span className="truncate">Google Sheets</span>
              </div>
              <span className={`text-[10px] px-1.5 py-0.5 rounded-full ${linkedSpreadsheetId ? 'bg-emerald-500/20 text-emerald-300 font-bold' : 'bg-slate-800 text-slate-400'}`}>
                {linkedSpreadsheetId ? 'Vinculado' : 'Conectar'}
              </span>
            </button>
          </div>
        )}
      </nav>

      <div className="p-4 m-3 bg-indigo-950/50 border border-indigo-900/60 rounded-xl text-xs text-indigo-200">
        <div className="flex items-center gap-2 font-bold text-white mb-1">
          <Clock className="w-4 h-4 text-cyan-400 animate-spin" style={{ animationDuration: '6s' }} />
          <span>SLA Automático 48h</span>
        </div>
        <p className="text-[11px] text-indigo-300 leading-relaxed">
          Cada transição de etapa dispara um timer estrito de 48 horas. Atrasos são registrados permanentemente.
        </p>
      </div>
    </aside>
  );
};
