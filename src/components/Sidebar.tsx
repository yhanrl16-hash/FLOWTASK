import {archiveNavigationCount} from '../utils/archiveNavigation';
import {approvalNavigationCount} from '../utils/approvalNavigation';
import { APP_VERSION } from '../services/releaseNotes';
import {FlowtaskBrandMark} from './FlowtaskBrandMark';
import React from 'react';
import {
  LayoutDashboard,
  CalendarDays,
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
  Sliders,
  ShieldAlert,
  Clock,
  FileSpreadsheet,
  Calculator,
  MessageSquare,
  Settings2,
} from 'lucide-react';
import { User, ProcessTask, Stage } from '../types';
import { getOverdueProcesses,getProcessesInNavigationGroup } from '../utils/processNavigationCounts';
import {orderSidebarItems, type SidebarOrder} from '../utils/sidebarOrder';
import {getMyPendingTasks} from '../utils/myPendingTasks';
import {isSimulationView} from '../utils/simulationNavigation';

export type WorkspaceItem = 'calendar' | 'notes' | 'simulation';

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

export const workspaceItems = [
    {id:'calendar',label:'Calendário',icon:CalendarDays},
    {id:'notes',label:'Notas',icon:NotebookPen},
    {id:'simulation',label:'Simulação',icon:Calculator},
  ] as const;

export function getSidebarItems(stages: Stage[]) {
  const navItems: {
    id: NavView | 'workspace';
    label: string;
    icon: React.ElementType;
    badgeVariant?: 'red' | 'amber' | 'blue' | 'gray';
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
      badgeVariant: 'gray',
    },
    {
      id: 'my_tasks',
      label: 'Minhas Tarefas',
      icon: UserCheck,
      badgeVariant: 'blue',
    },
    {
      id: 'overdue',
      label: 'Processos Vencidos',
      icon: AlertOctagon,
      badgeVariant: 'red',
    },
    {
      id: 'approvals',
      label: 'Aprovação',
      icon: CheckSquare,
      badgeVariant: 'amber',
    },
    {
      id: 'payments',
      label: 'Controle de Pagamento',
      icon: CreditCard,
      badgeVariant: 'blue',
    },
    {
      id: 'completed',
      label: 'Finalizados',
      icon: CheckCircle,
      badgeVariant: 'gray',
    },
    {
      id: 'archive',
      label: 'Arquivo',
      icon: Archive,
      badgeVariant: 'gray',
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
  for (const category of Array.from(new Set(stages.flatMap(s=>[s.sidebarGroup,...(s.sidebarGroups||[])]).filter((x):x is string=>Boolean(x)&&!builtinGroups.has(x!)&&x!.normalize('NFD').replace(/[\u0300-\u036f]/g,'').trim().toLowerCase()!=='concluido')))) {
    navItems.splice(navItems.findIndex(item=>item.id==='advanced_settings'),0,{
      id: `category:${encodeURIComponent(category)}` as NavView,
      label: category,
      icon: Layers,
      badgeVariant: 'gray'
    });
  }
  const order = ['dashboard', 'workspace', 'all_tasks', 'audit', 'advanced_settings'];
  return orderSidebarItems(navItems, order);
}

interface SidebarProps {
  order?: SidebarOrder;
  currentView: NavView;
  onSelectView: (view: NavView) => void;
  calendarTab?: 'calendar' | 'notes';
  onSelectWorkspaceItem?: (item: WorkspaceItem) => void;
  currentUser: User;
  tasks: ProcessTask[];
  now: Date;
  stages?: Stage[];
  /** Contadores só refletem dados confirmados do Firestore. */
  processDataReady?: boolean;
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
  processDataReady=true,
  onOpenGoogleSheets,
  linkedSpreadsheetId,
  onEditBrandImage,
  order = {},
}) => {
  const activeView = ['accounts', 'rules_config', 'stage_config'].includes(currentView)
    ? 'advanced_settings'
    : currentView;
  const simulationActive=isSimulationView(currentView);
  const workspaceActive = currentView === 'calendar'||simulationActive;
  const [workspaceOpen, setWorkspaceOpen] = React.useState(() => workspaceActive);
  React.useEffect(() => {
    if (workspaceActive) setWorkspaceOpen(true);
  }, [currentView]);
  const allCount = tasks.length;
  const myTasksCount = getMyPendingTasks(tasks, currentUser.name, stages).length;

  // As abas, o dashboard e as listas usam exatamente a mesma classificação.
  // Agrupamento de etapa não é equivalente a conclusão financeira ou aprovação.
  const overdueCount = getOverdueProcesses(tasks,stages,now).length;
  const approvalsCount = approvalNavigationCount(tasks,stages,now);
  const paymentsCount = getProcessesInNavigationGroup(tasks,stages,'payments').length;
  const completedCount = getProcessesInNavigationGroup(tasks,stages,'completed').length;
  const archiveCount = archiveNavigationCount(tasks,stages);

  const navItems = orderSidebarItems(getSidebarItems(stages), order.main);
  const badges: Partial<Record<string, number>> = {
    all_tasks: allCount, my_tasks: myTasksCount, overdue: overdueCount,
    approvals: approvalsCount, payments: paymentsCount, completed: completedCount, archive: archiveCount,
  };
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
        <span className="ft-brand-wordmark text-[25px]" aria-hidden="true"/>
        <span className="text-[10px] leading-[12px] font-semibold text-blue-200">v{APP_VERSION}</span>
       </span>
      </div>
      <nav aria-label="Navegação principal" className="flex-1 px-3 space-y-1 overflow-y-auto">
        <div className="hidden lg:block text-[10px] font-bold text-slate-400 uppercase tracking-wider px-3 py-1">
          Navegação
        </div>
        {navItems.map((item) => {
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
                  className="ft-workspace-toggle relative w-full flex items-center justify-between gap-2 px-2 py-3 text-sm font-semibold transition lg:px-3"
                >
                  <div className="flex min-w-0 items-center gap-2.5">
                    <PanelsTopLeft className="h-4 w-4 shrink-0" aria-hidden="true"/>
                    <span className={`ft-workspace-label hidden truncate lg:inline ${workspaceActive?'font-extrabold text-cyan-300':'text-slate-300'}`}>Workspace</span>
                  </div>
                  <ChevronDown className={`hidden h-4 w-4 shrink-0 transition-transform lg:block ${workspaceOpen?'rotate-180':''}`} aria-hidden="true"/>
                  <span className="sr-only">{workspaceOpen?'Recolher':'Expandir'} opções de Workspace</span>
                </button>
                {workspaceOpen && (
                  <div id="workspace-menu" role="group" aria-label="Ferramentas do Workspace" className="space-y-1 pl-1.5 lg:ml-4">
                    {orderSidebarItems(workspaceItems, order.workspace).map(child => {
                      const ChildIcon = child.icon;
                      const selected = child.id==='simulation'?simulationActive:currentView==='calendar'&&calendarTab===child.id;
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
                          className="ft-navigation-tab ft-workspace-child relative flex w-full items-center gap-2.5 px-2 py-2.5 text-left text-xs font-semibold transition lg:px-3"
                        >
                          <ChildIcon className="h-4 w-4 shrink-0" aria-hidden="true"/>
                          <span className={`ft-menu-label hidden truncate lg:inline ${selected?'font-extrabold text-cyan-300':'text-slate-300'}`}>{child.label}</span>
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
          const badge = badges[item.id] ?? (item.id.startsWith('category:') ? tasks.filter(task => {
            const stage = stages.find(candidate => candidate.id === task.currentStageId);
            return stage?.sidebarGroups?.length ? stage.sidebarGroups.includes(item.label) : stage?.sidebarGroup === item.label;
          }).length : 0);
          return (
            <button
              key={item.id}
              title={item.label}
              type="button"
              aria-label={item.label}
              aria-current={isActive ? 'page' : undefined}
              onClick={() => onSelectView(route)}
              className="ft-navigation-tab relative w-full flex items-center justify-between px-2 lg:px-3 py-3 text-sm font-semibold transition cursor-pointer"
            >
              <div className="flex items-center gap-2.5 truncate">
                <Icon className="w-4 h-4 shrink-0 text-slate-400" />
                <span className={`ft-menu-label hidden truncate lg:inline ${isActive?'font-extrabold text-cyan-300':'text-slate-300'}`}>{item.label}</span>
              </div>
              {isActive && (
                <span className="sr-only">Seção atual</span>
              )}
              {processDataReady && badge > 0 && (
                <span
                  className={`hidden lg:inline text-[11px] px-2 py-0.5 rounded-full shrink-0 ${
                    getBadgeStyle(item.badgeVariant)
                  }`}
                >
                  {badge}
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

