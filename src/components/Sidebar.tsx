import { APP_VERSION } from '../services/releaseNotes';
import {FlowtaskBrandMark} from './FlowtaskBrandMark';
import React, {useState} from 'react';
import {
  LayoutDashboard,
  CalendarDays,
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
  ChevronDown,
  ChevronRight,
} from 'lucide-react';
import { User, ProcessTask, Stage } from '../types';
import { calculateSLA, isTaskClosed, isTaskCompletedOrFinal } from '../utils/sla';

export type NavView =
  | 'accounts'
  | 'dashboard'
  | 'calendar'
  | 'all_tasks'
  | 'my_tasks'
  | 'overdue'
  | 'approvals'
  | 'payments'
  | 'completed'
  | 'reports'
  | 'installment_maintenance'
  | 'comment_generator'
  | 'simulation'
  | 'rules_config'
  | 'stage_config'
  | 'audit'
  | 'about'
  | 'advanced_settings';

interface SidebarProps {
  currentView: NavView;
  onSelectView: (view: NavView) => void;
  selectedMyTaskStageId?: string | null;
  onSelectMyTaskStage?: (id: string | null) => void;
  currentUser: User;
  tasks: ProcessTask[];
  now: Date;
  stages?: Stage[];
  onOpenGoogleSheets?: () => void;
  linkedSpreadsheetId?: string | null;
  onEditBrandImage?: () => void;
}

export const Sidebar: React.FC<SidebarProps> = ({
  currentView,
  onSelectView,
  selectedMyTaskStageId = null,
  onSelectMyTaskStage,
  currentUser,
  tasks,
  now,
  stages = [],
  onOpenGoogleSheets,
  linkedSpreadsheetId,
  onEditBrandImage,
}) => {
  const [myTasksExpanded,setMyTasksExpanded] = useState(false);
  const activeView = ['accounts', 'rules_config', 'stage_config'].includes(currentView)
    ? 'advanced_settings'
    : ['simulation','comment_generator','installment_maintenance'].includes(currentView)?'simulation':currentView;
  const allCount = tasks.length;
  const myTasksCount = tasks.filter(
    (t) => t.currentAssignee.toLowerCase() === currentUser.name.toLowerCase()
  ).length;

  const overdueCount = tasks.filter((t) => {
    if (isTaskClosed(t.currentStageId, stages)) return false;
    const sla = calculateSLA(t.currentStageStartedAt, now);
    return sla.isOverdue;
  }).length;

  const belongsTo = (stage: Stage | undefined, group: NonNullable<Stage['sidebarGroup']>) => stage?.sidebarGroup ? stage.sidebarGroup === group : group === 'payments' ? Boolean(stage?.isPaymentStage || (stage && ['stage-8','stage-9','stage-10'].includes(stage.id))) : group === 'approvals' ? Boolean(stage?.isApprovalStage || (stage && ['stage-5','stage-6'].includes(stage.id))) : group === 'completed' ? Boolean(stage?.isFinal) : Boolean(!stage?.isPaymentStage && !stage?.isApprovalStage && !stage?.isFinal);

  const approvalsCount = tasks.filter((t) => {
    const st = stages.find((s) => s.id === t.currentStageId);
    return belongsTo(st, 'approvals');
  }).length;

  const paymentsCount = tasks.filter((t) => {
    const st = stages.find((s) => s.id === t.currentStageId);
    return belongsTo(st, 'payments');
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
      label: 'Dashboard',
      icon: LayoutDashboard,
    },
    {
      id: 'calendar',
      label: 'Calendário',
      icon: CalendarDays,
    },
    {
      id: 'all_tasks',
      label: 'Processos',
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
      label: 'Relatórios',
      icon: BarChart3,
    },
    {
      id: 'simulation',
      label: 'Simulação',
      icon: Calculator,
    },
    {
      id: 'advanced_settings',
      label: 'Configurações',
      icon: Settings2,
    },
    {
      id: 'about',
      label: 'Sobre o FLOWTASK',
      icon: MessageSquare,
    },
    {
      id: 'audit',
      label: 'Auditoria',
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
    <aside className="flowtask-sidebar fixed inset-y-0 left-0 z-40 w-16 lg:w-56 bg-[#102747] border-r border-blue-950 flex flex-col shrink-0 overflow-y-auto">
      <div className="flex h-16 shrink-0 items-center justify-center gap-1 lg:justify-start lg:gap-2 lg:px-3">
       <button type="button" onClick={onEditBrandImage} disabled={!onEditBrandImage} title="Personalizar ícone do FLOWTASK com imagem do computador"
        aria-label="Alterar ícone do FLOWTASK: carregar imagem do computador"
        className="flex h-12 w-12 shrink-0 items-center justify-center rounded-lg transition-colors hover:bg-white/10 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-300 disabled:cursor-default">
        <FlowtaskBrandMark size="sm"/>
       </button>
       <span className="hidden h-10 min-w-0 flex-col justify-center text-white lg:flex" aria-label={`FLOWTASK, versão ${APP_VERSION}`}>
        <span className="whitespace-nowrap text-[25px] leading-[26px] font-black tracking-[-0.06em]">FLOWTASK</span>
        <span className="text-[10px] leading-[12px] font-semibold text-blue-200">v{APP_VERSION}</span>
       </span>
      </div>
      <nav aria-label="Navegação principal" className="flex-1 px-3 space-y-1 overflow-y-auto">
        <div className="hidden lg:block text-[10px] font-bold text-slate-400 uppercase tracking-wider px-3 py-1">
          Navegação
        </div>
        {navItems.sort((a, b) => { const order = ['dashboard', 'calendar', 'all_tasks', 'reports', 'simulation', 'audit', 'advanced_settings']; return (order.includes(a.id) ? order.indexOf(a.id) : 99) - (order.includes(b.id) ? order.indexOf(b.id) : 99); }).map((item) => {
          const isActive = activeView === item.id;
          const Icon = item.icon;
          return (
            <React.Fragment key={item.id}>
            <button
              title={item.label}
              type="button"
              aria-label={item.label}
              aria-current={isActive ? 'page' : undefined}
              onClick={() => {if(item.id === 'my_tasks'){setMyTasksExpanded(open=>!open);onSelectMyTaskStage?.(null);onSelectView('my_tasks');}else{onSelectView(item.id);}}}
              className={`relative w-full flex items-center justify-between px-2 lg:px-3 py-3 rounded-lg text-sm font-semibold transition cursor-pointer ${
                isActive
                  ? 'bg-blue-700 text-white shadow-sm'
                  : 'text-slate-300 hover:bg-slate-800 hover:text-white'
              }`}
            >
              {isActive && (
                <span aria-hidden="true" className="absolute inset-y-2 left-0 w-1 rounded-full bg-cyan-300" />
              )}
              <div className="flex items-center gap-2.5 truncate">
                <Icon className={`w-4 h-4 shrink-0 ${isActive ? 'text-white' : 'text-slate-400'}`} />
                <span className="hidden truncate lg:inline">{item.label}</span>
              </div>
              {isActive && (
                <span aria-hidden="true" title="Seção atual" className="ml-1 h-2 w-2 shrink-0 rounded-full bg-cyan-200 ring-2 ring-blue-900 lg:hidden" />
              )}
              {isActive && (
                <span className="sr-only">Seção atual</span>
              )}
              {item.id==='my_tasks'&&<span className="hidden lg:inline">{myTasksExpanded?<ChevronDown className="h-4 w-4"/>:<ChevronRight className="h-4 w-4"/>}</span>}
              {item.badge !== undefined && item.badge > 0 && (
                <span
                  className={`hidden lg:inline text-[11px] px-2 py-0.5 rounded-full shrink-0 ${
                    isActive ? 'bg-white/20 text-white' : getBadgeStyle(item.badgeVariant)
                  }`}
                >
                  {item.badge}
                </span>
              )}
            </button>
            {item.id==='my_tasks'&&myTasksExpanded&&<div className="ml-1 space-y-1 border-l border-slate-600 pl-2 lg:ml-4" aria-label="Etapas das minhas tarefas">
              <button type="button" title="Todas as etapas" aria-current={currentView==='my_tasks'&&selectedMyTaskStageId===null?'page':undefined} onClick={()=>{onSelectMyTaskStage?.(null);onSelectView('my_tasks');}} className={`w-full rounded-md px-2 py-2 text-left text-xs font-semibold ${currentView==='my_tasks'&&selectedMyTaskStageId===null?'bg-blue-700 text-white':'text-slate-300 hover:bg-slate-700'}`}><span className="lg:hidden">Todas</span><span className="hidden lg:inline">Todas as etapas ({myTasksCount})</span></button>
              {[...stages].sort((a,b)=>a.order-b.order).map(stage=>{
                const count=tasks.filter(task=>task.currentAssignee.toLowerCase()===currentUser.name.toLowerCase()&&task.currentStageId===stage.id).length;
                const active=currentView==='my_tasks'&&selectedMyTaskStageId===stage.id;
                return <button key={stage.id} type="button" title={stage.name} aria-label={stage.name+', '+count+' tarefas'} aria-current={active?'page':undefined} onClick={()=>{onSelectMyTaskStage?.(stage.id);onSelectView('my_tasks');}} className={`w-full rounded-md px-2 py-2 text-left text-xs ${active?'bg-blue-700 font-semibold text-white':'text-slate-300 hover:bg-slate-700'}`}><span className="lg:hidden">{stage.order}</span><span className="hidden lg:block break-words">{stage.name} <span className="text-[10px] opacity-80">({count})</span></span></button>;
              })}
            </div>}
            </React.Fragment>
          );
        })}

        {onOpenGoogleSheets && (
          <div className="pt-2">
            <button
              type="button"
              aria-label="Google Sheets"
              title="Google Sheets"
              onClick={onOpenGoogleSheets}
              className="w-full flex items-center justify-between px-2 lg:px-3 py-3 rounded-lg text-sm font-bold bg-emerald-950/60 hover:bg-emerald-900/80 text-emerald-300 border border-emerald-800/60 transition cursor-pointer"
            >
              <div className="flex items-center gap-2.5 truncate">
                <FileSpreadsheet className="w-4 h-4 text-emerald-400 shrink-0" />
                <span className="hidden truncate lg:inline">Google Sheets</span>
              </div>
              <span className={`text-[10px] px-1.5 py-0.5 rounded-full ${linkedSpreadsheetId ? 'bg-emerald-500/20 text-emerald-300 font-bold' : 'bg-slate-800 text-slate-400'}`}>
                {linkedSpreadsheetId ? 'Vinculado' : 'Conectar'}
              </span>
            </button>
          </div>
        )}
      </nav>

      <div className="hidden lg:block p-4 m-3 bg-indigo-950/50 border border-indigo-900/60 rounded-xl text-xs text-indigo-200">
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

