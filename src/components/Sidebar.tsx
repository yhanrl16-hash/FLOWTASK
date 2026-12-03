import {archiveNavigationCount} from '../utils/archiveNavigation';
import {approvalNavigationCount} from '../utils/approvalNavigation';
import { APP_VERSION } from '../services/releaseNotes';
import {FlowtaskBrandMark} from './FlowtaskBrandMark';
import React from 'react';
import {DEFAULT_NAV,DEFAULT_DOCK,NAV_GROUPS,navigationGroup,type NavigationPrefs} from '../utils/navigationStudio';
import {correctionProcesses} from '../utils/correctionNavigation';
import {FilePenLine,FileText,Star,PanelLeftClose,PanelLeftOpen} from 'lucide-react';
import {navigationProcessLists,navigationGroupCount} from '../utils/navigationGroupCounts';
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
  | 'correction'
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
    {id:'correction',label:'Processos em Correção',icon:FilePenLine,badgeVariant:'amber'},
    {id:'reports',label:'Relatórios',icon:FileText},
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
  preferences?: NavigationPrefs;
  onPreferences?: (prefs:NavigationPrefs)=>void;
  onToggle?:()=>void;
  onSettingsSection?:(section:string)=>void;
  settingsSection?:string;
  dashboardTab?:string;
  clockReady?:boolean;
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
  order = {},preferences=DEFAULT_NAV,onPreferences,onToggle,onSettingsSection,settingsSection,dashboardTab,clockReady=true,
}) => {
  const activeView = ['accounts', 'rules_config', 'stage_config'].includes(currentView)?'advanced_settings':currentView;
  const simulationActive=isSimulationView(currentView);
  const workspaceActive=currentView==='calendar'||simulationActive;
  const compact=preferences.sidebar==='compact';
  const [expanded,setExpanded]=React.useState<string[]>(()=>preferences.rememberGroups?preferences.expanded:DEFAULT_NAV.expanded);
  React.useEffect(()=>{if(preferences.rememberGroups)setExpanded(preferences.expanded);},[preferences.expanded,preferences.rememberGroups]);
  React.useEffect(()=>{if(preferences.autoExpand){const group=navigationGroup(currentView);setExpanded(old=>preferences.autoCollapse?[group]:old.includes(group)?old:[...old,group]);}},[currentView,preferences.autoExpand,preferences.autoCollapse]);
  const toggleGroup=(id:string)=>{const next=expanded.includes(id)?expanded.filter(g=>g!==id):preferences.autoCollapse?[id]:[...expanded,id];setExpanded(next);if(preferences.rememberGroups)onPreferences?.({...preferences,expanded:next});};
  const allCount=tasks.length;
  const myTasksCount=getMyPendingTasks(tasks,currentUser.name,stages).length;
  const overdueCount=getOverdueProcesses(tasks,stages,now).length;
  const approvalsCount=approvalNavigationCount(tasks,stages,now);
  const paymentsCount=getProcessesInNavigationGroup(tasks,stages,'payments').length;
  const completedCount=getProcessesInNavigationGroup(tasks,stages,'completed').length;
  const archiveCount=archiveNavigationCount(tasks,stages);
  const badges:Partial<Record<string,number>>={all_tasks:allCount,my_tasks:myTasksCount,correction:correctionProcesses(tasks,stages).length,overdue:overdueCount,approvals:approvalsCount,payments:paymentsCount,completed:completedCount,archive:archiveCount};
  const navItems=orderSidebarItems(getSidebarItems(stages),preferences.order.main??order.main);
  type Item={id:string;label:string;icon:React.ElementType;badgeVariant?:string;action:()=>void;active:boolean};
  const items:Item[]=navItems.filter(item=>item.id!=='workspace').map(item=>({...item,active:(item.id==='reports'?currentView==='dashboard'&&dashboardTab==='reports':activeView===item.id&&(item.id!=='dashboard'||dashboardTab!=='reports')),action:()=>onSelectView(item.id as NavView)}));
  items.push(...orderSidebarItems(workspaceItems,preferences.order.workspace??order.workspace).map(child=>({...child,active:child.id==='simulation'?simulationActive:workspaceActive&&currentView==='calendar'&&calendarTab===child.id,action:()=>onSelectWorkspaceItem?onSelectWorkspaceItem(child.id):onSelectView(child.id==='notes'?'calendar':child.id)})));
  if(onOpenGoogleSheets)items.push({id:'sheets',label:'Google Sheets',icon:FileSpreadsheet,active:false,action:onOpenGoogleSheets});
  const visible=items.filter(i=>i.id==='advanced_settings'||!preferences.hidden.includes(i.id)||i.active);
  const processLists=React.useMemo(()=>processDataReady&&preferences.showCounts?navigationProcessLists(tasks,stages,currentUser.name,now,clockReady):{},[processDataReady,preferences.showCounts,tasks,stages,currentUser.name,now,clockReady]);
  const button=(item:Item,key=item.id)=>{const Icon=item.icon;const badge=badges[item.id]??(item.id.startsWith('category:')?tasks.filter(t=>{const stage=stages.find(s=>s.id===t.currentStageId);return stage?.sidebarGroups?.length?stage.sidebarGroups.includes(item.label):stage?.sidebarGroup===item.label;}).length:undefined);return <button key={key} type="button" title={item.label} aria-label={item.label} aria-current={item.active?'page':undefined} onClick={item.action} className="ft-navigation-tab ft-nav-studio-link relative flex w-full items-center gap-2 rounded-lg px-2 py-2.5 text-left text-sm font-semibold"><Icon size={17} className="shrink-0"/><span className="ft-menu-label ft-nav-label flex-1 min-w-0">{item.label}</span>{item.id==='sheets'&&<span className="ft-nav-label text-[10px]">{linkedSpreadsheetId?'Vinculado':'Conectar'}</span>}{processDataReady&&(item.id!=='overdue'||clockReady)&&preferences.showCounts&&badge!==undefined&&(!preferences.hideZero||badge>0)&&<span className={'ft-nav-count rounded px-1.5 py-0.5 text-[10px] '+(item.badgeVariant==='red'?'bg-rose-800 text-white':item.badgeVariant==='amber'?'bg-amber-900 text-amber-100':'bg-slate-700 text-white')}>{badge}</span>}</button>;};
  const dockRef=React.useRef<HTMLElement>(null);
  React.useEffect(()=>{if(preferences.sidebar==='dock'){const nav=dockRef.current,active=nav?.querySelector<HTMLElement>('[aria-current="page"]');if(nav&&active){const left=active.offsetLeft-nav.offsetLeft;const right=left+active.offsetWidth;if(left<nav.scrollLeft)nav.scrollLeft=Math.max(0,left-8);else if(right>nav.scrollLeft+nav.clientWidth)nav.scrollLeft=right-nav.clientWidth+8;}}},[preferences.sidebar,currentView,calendarTab,dashboardTab]);
  if(preferences.sidebar==='dock'){
    const dock=preferences.dock??DEFAULT_DOCK;
    const ordered=[...visible.filter(i=>i.id==='dashboard'),...preferences.groups.flatMap(id=>visible.filter(i=>i.id!=='dashboard'&&i.id!=='about'&&navigationGroup(i.id)===id)),...visible.filter(i=>i.id==='about')];
    return <footer className="ft-operational-dock-slot" data-auto-hide={dock.autoHide} style={{'--ft-dock-speed':dock.speed+'ms'} as React.CSSProperties}>
      <nav ref={dockRef} className="ft-operational-dock" aria-label="Operational Dock" data-expand={dock.expand} data-zoom={dock.zoom} data-indicator={dock.indicator}>
        {ordered.map(item=>{const Icon=item.icon;const count=navigationGroupCount([item.id],processLists);const hasCount=processDataReady&&preferences.showCounts&&count!==undefined&&(!preferences.hideZero||count>0);
          return <button key={item.id} type="button" className="ft-dock-item" aria-label={item.label+(hasCount?` · ${count} processos`:'')} aria-current={item.active?'page':undefined} title={item.label} onClick={item.action}>
            <Icon size={22} className="ft-dock-icon" aria-hidden="true"/><span className="ft-dock-title">{item.label}</span>
            {hasCount&&<span className={'ft-dock-count '+(item.badgeVariant==='red'?'ft-dock-critical':item.badgeVariant==='amber'?'ft-dock-warning':'')}>{count}</span>}
          </button>;})}
      </nav>
    </footer>;
  }
  return <aside data-navigation-mode={preferences.sidebar} className="flowtask-sidebar ft-navigation-studio-sidebar fixed inset-y-0 left-0 z-40 flex flex-col overflow-y-auto">
    <div className="ft-nav-brand flex h-16 shrink-0 items-center gap-2 px-2">
      <button type="button" onClick={onEditBrandImage} disabled={!onEditBrandImage} title="Personalizar ícone do FLOWTASK"><FlowtaskBrandMark size="sm"/></button>
      <span className="ft-nav-label flex-1 min-w-0" aria-label={`FLOWTASK, versão ${APP_VERSION}`}><span className="ft-brand-wordmark block text-xl"/><span className="text-[10px]">v{APP_VERSION}</span></span>
      <button type="button" aria-label="Alternar menu lateral" title="Alternar menu lateral" onClick={onToggle}>{compact?<PanelLeftOpen size={18}/>:<PanelLeftClose size={18}/>}</button>
    </div>
    <nav aria-label="Navegação principal" className="flex-1 px-2 space-y-2 overflow-y-auto">
      {visible.filter(i=>i.id==='dashboard').map(i=>button(i))}
      {preferences.showFavorites&&preferences.favorites.some(id=>visible.some(i=>i.id===id))&&<section><p className="ft-nav-label flex gap-2 px-2 text-xs font-bold"><Star size={14}/> Favoritos</p>{preferences.favorites.map(id=>visible.find(i=>i.id===id)).filter((i):i is Item=>!!i).map(i=>button(i,'favorite:'+i.id))}</section>}
      {preferences.groups.map(id=>{const group=NAV_GROUPS.find(g=>g[0]===id);const rows=visible.filter(i=>i.id!=='dashboard'&&i.id!=='about'&&navigationGroup(i.id)===id);if(!group||!rows.length)return null;const active=rows.some(i=>i.active),open=expanded.includes(id)||active&&preferences.autoExpand;const Icon=rows[0].icon;const total=navigationGroupCount(rows.map(i=>i.id),processLists);const showTotal=processDataReady&&preferences.showCounts&&total!==undefined&&(!preferences.hideZero||total>0);return <section key={id} className="ft-nav-group"><button type="button" className="ft-workspace-toggle relative flex w-full items-center gap-2 rounded-lg px-2 py-2 text-xs font-bold" aria-label={(preferences.groupNames[id]||group[1])+(showTotal?` · ${total} processos únicos`: '')} aria-expanded={open} onClick={()=>{if(compact||typeof window!=='undefined'&&window.matchMedia('(max-width:850px)').matches&&preferences.sidebar!=='floating')onToggle?.();toggleGroup(id);}}><Icon size={17}/><span className="ft-nav-label flex-1 text-left">{preferences.groupNames[id]||group[1]}</span>{showTotal&&<span className="ft-nav-count ft-nav-group-count rounded bg-slate-700 px-1.5 py-0.5 text-[10px] font-bold text-white tabular-nums shrink-0" title={`${total} processos únicos neste grupo`}>{total}</span>}<ChevronDown size={14} className={'ft-nav-label shrink-0 '+(open?'rotate-180':'')}/></button>{open&&<div className="ft-nav-children space-y-1">{rows.map(i=>button(i))}</div>}</section>;})}
      {visible.filter(i=>i.id==='about').map(i=>button(i))}
    </nav>
  </aside>;
};
