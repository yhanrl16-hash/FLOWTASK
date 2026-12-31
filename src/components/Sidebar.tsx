import { APP_VERSION } from '../services/releaseNotes';
import {FlowtaskBrandMark} from './FlowtaskBrandMark';
import React from 'react';
import {DEFAULT_NAV,DEFAULT_DOCK,primaryNavigationId,primaryNavigationOrder,type PrimaryNavId,type NavigationPrefs} from '../utils/navigationStudio';
import {FilePenLine,FileText,Star,PanelLeftClose,PanelLeftOpen} from 'lucide-react';
import {navigationGroupCount} from '../utils/navigationGroupCounts';
import {stageDockLists} from '../utils/stageDockRouting';
import {
  Plus, Search, Menu, X,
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
import {orderSidebarItems, type SidebarOrder} from '../utils/sidebarOrder';

export type WorkspaceItem = 'calendar' | 'notes' | 'knowledge' | 'finance' | 'malote' | 'email';

export type NavView =
  | 'accounts'
  | 'dashboard'
  | 'calendar'
  | 'flowcharts'
  | 'all_tasks'
  | 'my_tasks'
  | 'correction'
  | 'overdue'
  | 'conference'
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
    {id:'simulation',label:'Simulação',icon:Calculator},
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

export function getPrimaryNavigationItems():{id:PrimaryNavId;label:string;icon:React.ElementType;countIds?:string[]}[]{
 return [
 {id:'dashboard',label:'Dashboard',icon:LayoutDashboard},
 {id:'calendar',label:'Workspace',icon:PanelsTopLeft},
 {id:'all_tasks',label:'Processos',icon:Layers,countIds:['all_tasks']},
 {id:'conference',label:'Processos em conferência',icon:UserCheck,countIds:['conference']},
 {id:'correction',label:'Processos em Correção',icon:FilePenLine,countIds:['correction']},
 {id:'approvals',label:'Aprovação',icon:CheckSquare,countIds:['approvals']},
 {id:'payments',label:'Controle de pagamento',icon:CreditCard,countIds:['payments']},
 {id:'archive',label:'Arquivo',icon:Archive,countIds:['archive']},
 {id:'simulation',label:'Simulação',icon:Calculator},
 {id:'advanced_settings',label:'Configurações',icon:Settings2}
 ];
}

function MinimizedProcessTitle({title}:{title:string}){
  const viewport=React.useRef<HTMLSpanElement>(null);
  const label=React.useRef<HTMLSpanElement>(null);
  const [distance,setDistance]=React.useState(0);
  React.useEffect(()=>{
    const measure=()=>setDistance(Math.max(0,(label.current?.scrollWidth||0)-(viewport.current?.clientWidth||0)));
    measure();const observer=new ResizeObserver(measure);
    if(viewport.current)observer.observe(viewport.current);if(label.current)observer.observe(label.current);
    return ()=>observer.disconnect();
  },[title]);
  return <span ref={viewport} className="ft-minimized-title"><span ref={label} className={distance>1?'ft-minimized-marquee':''} style={{'--ft-marquee-distance':distance+'px','--ft-marquee-duration':Math.max(5,distance/22)+'s'} as React.CSSProperties}>{title}</span></span>;
}
interface SidebarProps {
  minimizedProcesses?:ProcessTask[];
  onRestoreProcess?:(id:string)=>void;
  onCloseMinimizedProcess?:(id:string)=>void;
  canCreate?:boolean;
  onOpenNewTask?:()=>void;
  onOpenSearch?:()=>void;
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
  calendarTab?: WorkspaceItem;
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

// Apenas telas de toque compactas. Uma janela estreita no PC mantém o dock original.
const mobileDockQuery='(pointer: coarse) and (max-width: 960px)';
function watchMobileDock(update:()=>void){
  const media=window.matchMedia(mobileDockQuery);
  media.addEventListener('change',update);
  return ()=>media.removeEventListener('change',update);
}
const isMobileDock=()=>window.matchMedia(mobileDockQuery).matches;

export const Sidebar: React.FC<SidebarProps> = ({
  currentView,canCreate=false,onOpenNewTask,onOpenSearch,minimizedProcesses=[],onRestoreProcess,onCloseMinimizedProcess,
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
  const compact=preferences.sidebar==='compact';
  const active=primaryNavigationId(currentView);
  const catalog=getPrimaryNavigationItems();
  const ordered=primaryNavigationOrder(preferences.order.main??order.main).map(id=>catalog.find(i=>i.id===id)!);
  const processLists=React.useMemo(()=>processDataReady?stageDockLists(tasks,stages):{},[processDataReady,tasks,stages]);
  const correctionAlert=processDataReady&&(navigationGroupCount(['correction'],processLists)??0)>0;
  const items=ordered.map(item=>{
    const count=item.countIds?navigationGroupCount(item.countIds,processLists):undefined;
    const hasCount=processDataReady&&preferences.showCounts&&count!==undefined&&(!preferences.hideZero||count>0);
    return {...item,active:active===item.id,count,hasCount,action:()=>item.id==='calendar'&&onSelectWorkspaceItem?onSelectWorkspaceItem('calendar'):onSelectView(item.id)};
  });
  const button=(item:typeof items[number])=>{const Icon=item.icon;return <button key={item.id} type="button" title={item.label} aria-label={item.label+(item.hasCount?` · ${item.count} processos únicos`:'')} aria-current={item.active?'page':undefined} onClick={item.action} className={'ft-navigation-tab ft-nav-studio-link relative flex w-full items-center gap-2 rounded-lg px-2 py-2.5 text-left text-sm font-semibold'+(item.id==='correction'&&correctionAlert?' ft-correction-alert':'')}><Icon size={17} className="shrink-0"/><span className="ft-menu-label ft-nav-label flex-1 min-w-0">{item.label}</span>{item.hasCount&&<span className="ft-nav-count rounded bg-slate-700 px-1.5 py-0.5 text-[10px] font-bold text-white tabular-nums shrink-0">{item.count}</span>}</button>;};
  const mobile=React.useSyncExternalStore(watchMobileDock,isMobileDock,()=>false);
  const menuRef=React.useRef<HTMLDialogElement>(null);
  const dockRef=React.useRef<HTMLElement>(null);
  React.useEffect(()=>{
    if(preferences.sidebar!=='dock')return;
    const nav=dockRef.current,selected=nav?.querySelector<HTMLElement>('[aria-current="page"]');
    if(!nav||!selected)return;
    const reveal=()=>{const outer=nav.getBoundingClientRect(),inner=selected.getBoundingClientRect();if(inner.left<outer.left)nav.scrollLeft+=inner.left-outer.left-8;else if(inner.right>outer.right)nav.scrollLeft+=inner.right-outer.right+8;};
    reveal();
    // Recheck after the selected title finishes expanding.
    const timer=window.setTimeout(reveal,(preferences.dock??DEFAULT_DOCK).speed+20);
    return ()=>window.clearTimeout(timer);
  },[mobile,preferences.sidebar,currentView,calendarTab,dashboardTab,preferences.dock?.speed]);
  if(preferences.sidebar==='dock'){
    const dock=preferences.dock??DEFAULT_DOCK;
    const dockButton=(item:typeof items[number])=>{const Icon=item.icon;const {count,hasCount}=item;return <button key={item.id} type="button" className={'ft-dock-item'+(item.id==='correction'&&correctionAlert?' ft-correction-alert':'')} data-dock-id={item.id} aria-label={item.label+(hasCount?` · ${count} processos`:'')} aria-current={item.active?'page':undefined} title={item.label} onClick={item.action}>
      <Icon size={22} className="ft-dock-icon" aria-hidden="true"/><span className="ft-dock-title">{item.label}</span>
      {hasCount&&<span className="ft-dock-count">{count}</span>}
    </button>;};
    const minimizedSide=(side:number)=><div className={`ft-minimized-side ft-minimized-side-${side}`} aria-label={side===0?'Processos minimizados à esquerda':'Processos minimizados à direita'}>
      {minimizedProcesses.filter((_,i)=>i%2===side).map(task=><div className="ft-minimized-process" key={task.id}>
        <button type="button" className="ft-minimized-open" title={task.taskName} aria-label={'Restaurar '+task.taskName} onClick={()=>onRestoreProcess?.(task.id)}><MinimizedProcessTitle title={task.taskName}/></button>
        <button type="button" className="ft-minimized-close" aria-label={'Fechar '+task.taskName} title="Fechar processo minimizado" onClick={()=>onCloseMinimizedProcess?.(task.id)}>×</button>
      </div>)}
    </div>;
    if(mobile){
      const current=items.find(item=>item.active);
      const openMenu=()=>menuRef.current?.showModal();
      return <footer className="ft-mobile-bar">
        {minimizedSide(0)}
        <nav aria-label="Navegação principal">
          <button type="button" className={correctionAlert?'ft-correction-alert':undefined} aria-haspopup="dialog" onClick={openMenu}><Menu size={20}/>Menu</button>
          <button type="button" className="ft-mobile-current" aria-haspopup="dialog" onClick={openMenu}>
            {current?.label??'Todos os menus'}{current?.hasCount&&<b>{current.count}</b>}
          </button>
          {onOpenSearch&&<button type="button" aria-label="Pesquisar" onClick={onOpenSearch}><Search size={21}/></button>}
        </nav>
        {minimizedSide(1)}
        <dialog ref={menuRef} aria-label="Todos os menus" onClick={event=>{
          if(event.target===event.currentTarget)menuRef.current?.close();
        }}>
          <header><strong>Todos os menus</strong>
            <button type="button" aria-label="Fechar menu" onClick={()=>menuRef.current?.close()}><X size={22}/></button>
          </header>
          <div className="ft-mobile-options">
            {items.map(item=><button type="button" key={item.id} className={item.id==='correction'&&correctionAlert?'ft-correction-alert':undefined} aria-current={item.active?'page':undefined}
              onClick={()=>{menuRef.current?.close();item.action();}}>
              <item.icon size={20}/><span>{item.label}</span>{item.hasCount&&<b>{item.count}</b>}
            </button>)}
          </div>
        </dialog>
      </footer>;
    }
    return <footer className="ft-operational-dock-slot" data-auto-hide={dock.autoHide} style={{'--ft-dock-speed':dock.speed+'ms'} as React.CSSProperties}>
      {minimizedSide(0)}
      <nav ref={dockRef} className="ft-operational-dock" aria-label="Operational Dock" data-expand={dock.expand} data-zoom={dock.zoom} data-indicator={dock.indicator}>
        <div className="ft-dock-group ft-dock-left">{items.filter(item=>item.id!=='advanced_settings').slice(0,4).map(dockButton)}</div>
        <div className="ft-dock-center">
        </div>
        <div className="ft-dock-group ft-dock-right">
          {[...items.filter(item=>item.id!=='advanced_settings').slice(4),...items.filter(item=>item.id==='advanced_settings')].map(dockButton)}
          {onOpenSearch&&<button type="button" className="ft-dock-item ft-dock-search-trigger" data-dock-id="search" aria-label="Pesquisa global (Ctrl+K)" title="Pesquisar · Ctrl+K" onClick={onOpenSearch}><Search size={22} className="ft-dock-icon" aria-hidden="true"/><span className="ft-dock-title">Pesquisar</span></button>}
        </div>
      </nav>
      {minimizedSide(1)}
    </footer>;
  }
  return <aside data-navigation-mode={preferences.sidebar} className="flowtask-sidebar ft-navigation-studio-sidebar fixed inset-y-0 left-0 z-40 flex flex-col overflow-y-auto">
    <div className="ft-nav-brand flex h-16 shrink-0 items-center gap-2 px-2">
      <button type="button" onClick={onEditBrandImage} disabled={!onEditBrandImage} title="Personalizar ícone do FLOWTASK"><FlowtaskBrandMark size="sm"/></button>
      <span className="ft-nav-label flex-1 min-w-0" aria-label={`FLOWTASK, versão ${APP_VERSION}`}><span className="ft-brand-wordmark block text-xl"/><span className="text-[10px]">v{APP_VERSION}</span></span>
      <button type="button" aria-label="Alternar menu lateral" title="Alternar menu lateral" onClick={onToggle}>{compact?<PanelLeftOpen size={18}/>:<PanelLeftClose size={18}/>}</button>
    </div>
    <nav aria-label="Navegação principal" className="flex-1 px-2 space-y-2 overflow-y-auto">
      {items.map(button)}
      {canCreate&&onOpenNewTask&&<button type="button" onClick={onOpenNewTask} title="Novo processo" aria-label="Novo processo" className="ft-navigation-tab ft-nav-studio-link flex w-full items-center gap-2 rounded-lg bg-emerald-800 px-2 py-2.5 text-white"><Plus size={20}/><span className="ft-nav-label">Novo processo</span></button>}
      {onOpenSearch&&<button type="button" onClick={onOpenSearch} title="Pesquisa global" aria-label="Pesquisa global" className="ft-navigation-tab ft-nav-studio-link flex w-full items-center gap-2 rounded-lg px-2 py-2.5"><Search size={20}/><span className="ft-nav-label">Pesquisar</span></button>}
    </nav>
  </aside>;
};
