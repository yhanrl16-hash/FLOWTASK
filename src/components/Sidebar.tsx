import { APP_VERSION } from '../services/releaseNotes';
import {FlowtaskBrandMark} from './FlowtaskBrandMark';
import React from 'react';
import {
  LayoutDashboard,
  CalendarDays,
  GitBranch,
  NotebookPen,
  PanelsTopLeft,
  ChevronDown,
  Layers,
  UserCheck,
  AlertOctagon,
  CheckSquare,
  CreditCard,
  CheckCircle,
  Archive,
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
import { calculateProcessSLA, isTaskSlaExempt, isTaskCompletedOrFinal } from '../utils/sla';
import {getMyPendingTasks, isRoutedTo} from '../utils/myPendingTasks';

export type WorkspaceItem = 'calendar' | 'flowcharts' | 'notes';

export type NavView =
  | 'accounts'
  | 'dashboard'
  | 'calendar'
  | 'flowcharts'
  | 'all_tasks'
  | 'my_tasks'
  | 'overdue'
  | 'approvals'
  | 'payments'
  | 'completed'
  | 'archive'
  | `category:${string}`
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
  calendarTab?: 'calendar' | 'notes';
  onSelectWorkspaceItem?: (item: WorkspaceItem) => void;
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
  calendarTab = 'calendar',
  onSelectWorkspaceItem,
  currentUser,
  tasks,
  now,
  stages = [],
  onOpenGoogleSheets,
  linkedSpreadsheetId,
  onEditBrandImage,
}) => {
  const activeView = ['accounts', 'rules_config', 'stage_config'].includes(currentView)
    ? 'advanced_settings'
    : ['simulation','comment_generator','installment_maintenance'].includes(currentView)?'simulation':currentView;
  const workspaceActive = currentView === 'calendar' || currentView === 'flowcharts';
  const [workspaceOpen, setWorkspaceOpen] = React.useState(() => workspaceActive);
  React.useEffect(() => {
    if (workspaceActive) setWorkspaceOpen(true);
  }, [currentView]);
  const workspaceItems = [
    {id:'calendar',label:'Calendário',icon:CalendarDays},
    {id:'flowcharts',label:'Fluxogramas',icon:GitBranch},
    {id:'notes',label:'Notas',icon:NotebookPen},
  ] as const;
  const allCount = tasks.length;
  const myTasksCount = getMyPendingTasks(tasks, currentUser.name, stages).length;

  const overdueCount = tasks.filter((t) => {
    if (isTaskSlaExempt(t, stages)) return false;
    const sla = calculateProcessSLA(t, stages, now);
    return sla.isOverdue;
  }).length;

  const belongsTo = (stage: Stage | undefined, group: NonNullable<Stage['sidebarGroup']>) => stage?.sidebarGroups?.length ? stage.sidebarGroups.includes(group) : stage?.sidebarGroup ? stage.sidebarGroup === group : group === 'payments' ? Boolean(stage?.isPaymentStage || (stage && ['stage-8','stage-9','stage-10'].includes(stage.id))) : group === 'approvals' ? Boolean(stage?.isApprovalStage || (stage && ['stage-5','stage-6'].includes(stage.id))) : group === 'completed' ? Boolean(stage?.isFinal) : Boolean(!stage?.isPaymentStage && !stage?.isApprovalStage && !stage?.isFinal);

  const approvalsCount = tasks.filter((t) => {
    const st = stages.find((s) => s.id === t.currentStageId);
    return belongsTo(st, 'approvals');
  }).length;

  const paymentsCount = tasks.filter((t) => {
    const st = stages.find((s) => s.id === t.currentStageId);
    return isRoutedTo(t, 'payments') || belongsTo(st, 'payments');
  }).length;

  const completedCount = tasks.filter((t) => {const st=stages.find(s=>s.id===t.currentStageId);return st?.sidebarGroups?.length ? st.sidebarGroups.includes('completed') : st?.sidebarGroup ? st.sidebarGroup==='completed' : isTaskCompletedOrFinal(t.currentStageId,stages);}).length;
  const archiveCount = tasks.filter((t)=>t.isArchived || isRoutedTo(t, 'archive') || (()=>{const st=stages.find(s=>s.id===t.currentStageId);return st?.sidebarGroups?.length?st.sidebarGroups.includes('archive'):st?.sidebarGroup==='archive'})()).length;

  const navItems: {
    id: NavView | 'workspace';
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
      id: 'workspace',
      label: 'Workspace',
      icon: PanelsTopLeft,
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
      id: 'archive',
      label: 'Arquivo',
      icon: Archive,
      badge: archiveCount,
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

  const builtinGroups = new Set(['processes','payments','approvals','completed','archive']);
  for (const category of Array.from(new Set(stages.flatMap(s=>[s.sidebarGroup,...(s.sidebarGroups||[])]).filter((x):x is string=>Boolean(x)&&!builtinGroups.has(x!))))) {
    navItems.splice(navItems.findIndex(item=>item.id==='reports'),0,{
      id: `category:${encodeURIComponent(category)}` as NavView,
      label: category,
      icon: Layers,
      badge: tasks.filter(t=>(()=>{const st=stages.find(stage=>stage.id===t.currentStageId);return st?.sidebarGroups?.length?st.sidebarGroups.includes(category):st?.sidebarGroup===category})()).length,
      badgeVariant: 'gray'
    });
  }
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
        {navItems.sort((a, b) => { const order = ['dashboard', 'workspace', 'all_tasks', 'reports', 'simulation', 'audit', 'advanced_settings']; return (order.includes(a.id) ? order.indexOf(a.id) : 99) - (order.includes(b.id) ? order.indexOf(b.id) : 99); }).map((item) => {
          if (item.id === 'workspace') {
            return (
              <div key="workspace" className="ft-workspace-group space-y-1">
                <button
                  id="workspace-toggle"
                  type="button"
                  title="Workspace"
                  aria-label="Workspace"
                  aria-expanded={workspaceOpen}
                  aria-controls="workspace-menu"
                  data-active={workspaceActive}
                  onClick={() => setWorkspaceOpen(open => !open)}
                  className={`ft-workspace-toggle relative w-full flex items-center justify-between gap-2 rounded-lg px-2 py-3 text-sm font-semibold transition lg:px-3 ${workspaceActive
                    ? 'bg-blue-900/70 text-white ring-1 ring-cyan-400/50'
                    : 'text-slate-300 hover:bg-slate-800 hover:text-white'}`}
                >
                  <div className="flex min-w-0 items-center gap-2.5">
                    <PanelsTopLeft className="h-4 w-4 shrink-0" aria-hidden="true"/>
                    <span className="hidden truncate lg:inline">Workspace</span>
                  </div>
                  <ChevronDown className={`hidden h-4 w-4 shrink-0 transition-transform lg:block ${workspaceOpen?'rotate-180':''}`} aria-hidden="true"/>
                  <span className="sr-only">{workspaceOpen?'Recolher':'Expandir'} opções de Workspace</span>
                </button>
                {workspaceOpen && (
                  <div id="workspace-menu" role="group" aria-label="Ferramentas do Workspace" className="space-y-1 border-l-2 border-cyan-700/50 pl-1.5 lg:ml-4">
                    {workspaceItems.map(child => {
                      const ChildIcon = child.icon;
                      const selected = child.id === 'flowcharts'
                        ? currentView === 'flowcharts'
                        : currentView === 'calendar' && (child.id === 'notes' ? calendarTab === 'notes' : calendarTab !== 'notes');
                      return (
                        <button
                          key={child.id}
                          type="button"
                          title={child.label}
                          aria-label={child.label}
                          aria-current={selected ? 'page' : undefined}
                          onClick={() => {
                            if (onSelectWorkspaceItem) onSelectWorkspaceItem(child.id);
                            else onSelectView(child.id === 'notes' ? 'calendar' : child.id);
                          }}
                          className={`ft-navigation-tab ft-workspace-child relative flex w-full items-center gap-2.5 rounded-lg px-2 py-2.5 text-left text-xs font-semibold transition lg:px-3 ${selected
                            ? 'bg-blue-700 text-white shadow-sm'
                            : 'text-slate-300 hover:bg-slate-800 hover:text-white'}`}
                        >
                          {selected&&<span aria-hidden="true" className="absolute inset-y-1.5 left-0 w-0.5 rounded-full bg-cyan-300"/>}
                          <ChildIcon className="h-4 w-4 shrink-0" aria-hidden="true"/>
                          <span className="hidden truncate lg:inline">{child.label}</span>
                          {selected&&<span className="sr-only">Página atual</span>}
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>
            );
          }
          // Workspace is handled above; only actual NavView routes reach this button.
          const route = item.id as NavView;
          const isActive = activeView === route;
          const Icon = item.icon;
          return (
            <button
              key={item.id}
              title={item.label}
              type="button"
              aria-label={item.label}
              aria-current={isActive ? 'page' : undefined}
              onClick={() => onSelectView(route)}
              className={`ft-navigation-tab relative w-full flex items-center justify-between px-2 lg:px-3 py-3 rounded-lg text-sm font-semibold transition cursor-pointer ${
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

    </aside>
  );
};

