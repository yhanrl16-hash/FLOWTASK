import {DEFAULT_NAV,normalizeNavSearch,type NavigationPrefs} from '../utils/navigationStudio';
import {PanelLeft,Home,Settings,Palette,CalendarDays,RefreshCw,Star} from 'lucide-react';
import {searchProcesses} from '../utils/processSearch';
import {exitAccount} from '../services/accountAccess';
import {auth} from '../services/googleAuth';
import {usernameFromAuthEmail} from '../utils/usernameCredentials';
import {clearExportFile} from '../utils/exportDownload';
import type {ExportFile} from '../utils/exportDownload';
import {UsernamePasswordModal} from './UsernamePasswordModal';
import { OnlineUsersPanel } from './OnlineUsersPanel';
import type { PresenceLocation } from '../utils/presenceLocation';
import React, { useState } from 'react';
import {
  Clock,
  Bell,
  Search,
  Plus,
  Shield,
  User as UserIcon,
  ChevronDown,
  AlertTriangle,
  CheckCircle2,
  Info,
  X,
  ExternalLink,
  Download,
} from 'lucide-react';
import { User, NotificationItem, ProcessTask, Stage } from '../types';

interface NavbarProps {
 searchOpen:boolean;onSearchOpenChange:(open:boolean)=>void;
 preferences?:NavigationPrefs;commands?:{id:string;label:string;run:()=>void}[];onToggleSidebar?:()=>void;onNavigateHome?:()=>void;onOpenSettings?:()=>void;onOpenTheme?:()=>void;onOpenEvents?:()=>void;onOpenNotes?:()=>void;onOpenSimulation?:()=>void;onOpenReports?:()=>void;canCreate?:boolean;sync?:{ready:boolean;error:boolean;pending:number};now?:Date;
  currentUser: User;
  presenceLocation: PresenceLocation;
  users: User[];
  notifications: NotificationItem[];
  exportFile?: ExportFile | null;
  onMarkNotificationAsRead: (id: string) => void;
  onClearAllNotifications: () => void;
  onOpenNewTask: () => void;
  searchQuery: string;
  onSearchChange: (query: string) => void;
  tasks: ProcessTask[];
  stages: Stage[];
  onOpenTask: (task: ProcessTask) => void;
}

export const Navbar: React.FC<NavbarProps> = ({
  preferences=DEFAULT_NAV,commands=[],onToggleSidebar,onNavigateHome,onOpenSettings,onOpenTheme,onOpenEvents,onOpenNotes,onOpenSimulation,onOpenReports,canCreate=true,sync,now,
  searchOpen,onSearchOpenChange,
  currentUser,
  presenceLocation,
  users,
  notifications,
  exportFile,
  onMarkNotificationAsRead,
  onClearAllNotifications,
  onOpenNewTask,
  searchQuery,
  onSearchChange,
  tasks,
  stages,
  onOpenTask,
}) => {
  const [notificationTab,setNotificationTab]=useState<'all'|'critical'|'process'|'system'>('all');
  const [showCreate,setShowCreate]=useState(false);
  const [showSync,setShowSync]=useState(false);
  const [showFavorites,setShowFavorites]=useState(false);
  const searchInput=React.useRef<HTMLInputElement>(null);
  const accountRef=React.useRef<HTMLDivElement>(null);
  const quickRef=React.useRef<HTMLDivElement>(null);
  const syncRef=React.useRef<HTMLDivElement>(null);
  const favoritesRef=React.useRef<HTMLDivElement>(null);
  const [showUserMenu, setShowUserMenu] = useState(false);
  const [showPasswordChange,setShowPasswordChange]=useState(false);
  const [showNotifications, setShowNotifications] = useState(false);
  const notificationContainerRef = React.useRef<HTMLDivElement>(null);
  const [showSearchDropdown, setShowSearchDropdown] = useState(false);
  React.useEffect(()=>{if(searchOpen){setShowSearchDropdown(true);searchInput.current?.focus();}},[searchOpen]);

  React.useEffect(() => {
    if (!showNotifications) return;
    const closeOutside = (event: PointerEvent) => {
      if (event.target instanceof Node && !notificationContainerRef.current?.contains(event.target)) {
        setShowNotifications(false);
      }
    };
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setShowNotifications(false);
    };
    document.addEventListener('pointerdown', closeOutside, true);
    document.addEventListener('keydown', closeOnEscape);
    return () => {
      document.removeEventListener('pointerdown', closeOutside, true);
      document.removeEventListener('keydown', closeOnEscape);
    };
  }, [showNotifications]);

  const searchContainerRef=React.useRef<HTMLDivElement>(null);
  const [searchHistory,setSearchHistory]=useState<string[]>([]);
  React.useEffect(()=>setSearchHistory([]),[currentUser.id]);
  const rememberSearch=React.useCallback((value:string)=>{
    const query=value.trim();
    if(!query)return;
    setSearchHistory(previous=>[query,...previous.filter(item=>
      item.toLocaleLowerCase('pt-BR')!==query.toLocaleLowerCase('pt-BR'))].slice(0,3));
  },[]);
  const closeSearch=React.useCallback(()=>{
    rememberSearch(searchQuery);
    setShowSearchDropdown(false);onSearchOpenChange(false);
  },[rememberSearch,searchQuery,onSearchOpenChange]);
  React.useEffect(()=>{
    if(!showSearchDropdown)return;
    const closeOutside=(event:PointerEvent)=>{
      if(event.target instanceof Node&&!searchContainerRef.current?.contains(event.target))closeSearch();
    };
    document.addEventListener('pointerdown',closeOutside,true);
    return ()=>document.removeEventListener('pointerdown',closeOutside,true);
  },[showSearchDropdown,closeSearch]);
  React.useEffect(()=>{
    const key=(e:KeyboardEvent)=>{
      if(e.key==='Escape'){setShowSearchDropdown(false);onSearchOpenChange(false);setShowUserMenu(false);setShowCreate(false);setShowSync(false);setShowFavorites(false);return;}
      if(!preferences.shortcuts||e.defaultPrevented||e.repeat)return;
      if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='k'){e.preventDefault();onSearchOpenChange(true);setShowSearchDropdown(true);return;}
      if(!e.altKey||e.ctrlKey||e.metaKey||e.target instanceof HTMLElement&&(e.target.isContentEditable||['INPUT','TEXTAREA','SELECT'].includes(e.target.tagName)))return;
      const id:Record<string,string>={d:'dashboard',t:'my_tasks',c:'correction',a:'approvals'};
      const k=e.key.toLowerCase(),cmd=commands.find(c=>c.id===id[k]);
      if(cmd){e.preventDefault();cmd.run();}else if(k==='m'&&onToggleSidebar){e.preventDefault();onToggleSidebar();}else if(k==='n'&&canCreate){e.preventDefault();onOpenNewTask();}
    };
    const outside=(e:PointerEvent)=>{if(!(e.target instanceof Node))return;if(!accountRef.current?.contains(e.target))setShowUserMenu(false);if(!quickRef.current?.contains(e.target))setShowCreate(false);if(!syncRef.current?.contains(e.target))setShowSync(false);if(!favoritesRef.current?.contains(e.target))setShowFavorites(false);};
    document.addEventListener('keydown',key);document.addEventListener('pointerdown',outside);return()=>{document.removeEventListener('keydown',key);document.removeEventListener('pointerdown',outside);};
  },[preferences.shortcuts,commands,onToggleSidebar,canCreate,onOpenNewTask,onSearchOpenChange]);
  const query=normalizeNavSearch(searchQuery);
  const matchingCommands=query?commands.filter(c=>normalizeNavSearch(c.label).includes(query)).slice(0,10):[];
  const filteredNotifications=notifications.filter(n=>notificationTab==='all'||(notificationTab==='critical'?(n.pinned||n.severity==='error'):notificationTab==='process'?!!n.taskId:!n.taskId));
  const optional=(id:string)=>!preferences.topHidden.includes(id)&&(preferences.topbar!=='minimal'||['create','sync'].includes(id))&&(preferences.topbar!=='focus'||['create','sync','events'].includes(id));
  const toolClass='ft-nav-top-tool relative rounded-lg border border-transparent p-2 text-xs font-semibold hover:bg-white/10';
  const stageNames=new Map(stages.map(stage=>[stage.id,stage.name]));

  // Avisos críticos permanecem visíveis e não podem ser marcados como
  // resolvidos somente por um clique em "Marcar lidas".
  const unreadCount = notifications.filter(n=>!n.read).length+(exportFile?1:0);
  const acknowledgeableUnreadCount=notifications.filter(n=>!n.read&&!n.pinned).length;

  const filteredQuickTasks = searchProcesses(tasks,searchQuery);

  const getRoleBadgeColor = (role: string) => {
    switch (role) {
      case 'Administrador':
        return 'bg-purple-100 text-purple-700 border-purple-200';
      case 'Gestor':
        return 'bg-blue-100 text-blue-700 border-blue-200';
      case 'Aprovador':
        return 'bg-amber-100 text-amber-700 border-amber-200';
      case 'Responsável':
        return 'bg-emerald-100 text-emerald-700 border-emerald-200';
      default:
        return 'bg-slate-100 text-slate-700 border-slate-200';
    }
  };

  return <>
    <div ref={notificationContainerRef} className="ft-isolated-notifications">
              <button
                type="button"
                aria-label="Abrir ou fechar Central de Notificações"
                aria-expanded={showNotifications}
                onClick={() => setShowNotifications(!showNotifications)}
                className="ft-isolated-bell relative rounded-xl p-3 text-white transition cursor-pointer"
                title="Notificações e Alertas"
              >
                <Bell className="w-5 h-5" />
                {unreadCount > 0 && (
                  <span className="absolute top-1 right-1 flex items-center justify-center min-w-4 h-4 px-1 text-[10px] font-bold text-white bg-rose-600 rounded-full animate-pulse">
                    {unreadCount}
                  </span>
                )}
              </button>

              {showNotifications && (
                <div className="ft-notification-panel absolute right-0 top-full mt-2 w-[min(24rem,calc(100vw-2rem))] rounded-xl border border-slate-300 bg-white text-slate-900 shadow-2xl z-50 overflow-hidden" role="region" aria-label="Alertas de SLA e notificações">
                  <div className="ft-notification-header px-4 py-3 bg-slate-50 border-b border-slate-200 flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <Bell className="w-4 h-4 text-indigo-600" />
                      <span className="ft-notification-heading text-sm font-bold text-slate-900">Alertas de SLA & Notificações</span>
                    </div>
                    {acknowledgeableUnreadCount > 0 && (
                      <button
                        onClick={onClearAllNotifications}
                        className="ft-notification-link text-xs text-indigo-700 hover:text-indigo-900 font-medium cursor-pointer"
                      >
                        Marcar lidas
                      </button>
                    )}
                  </div>

                  <div className="flex flex-wrap gap-1 p-2">{([["all","Todas"],["critical","Críticas"],["process","Processos"],["system","Sistema"]] as const).map(([id,label])=><button key={id} aria-pressed={notificationTab===id} className="ft-navigation-tab rounded px-2 py-1 text-xs" onClick={()=>setNotificationTab(id)}>{label}</button>)}</div><div className="max-h-80 overflow-y-auto divide-y divide-slate-100">
                    {exportFile && (notificationTab==='all'||notificationTab==='system') && (
                      <div className="ft-notification-item flex gap-3 bg-blue-50 p-3" role="status" aria-label="Relatório pronto para baixar">
                        <Download className="mt-0.5 h-4 w-4 shrink-0 text-blue-700"/>
                        <div className="min-w-0 flex-1 space-y-1.5 text-xs">
                          <div className="flex items-center justify-between gap-2">
                            <strong className="ft-notification-title text-blue-950">Relatório pronto</strong>
                            <button type="button" aria-label="Fechar aviso de exportação" onClick={clearExportFile}
                              className="ft-notification-read rounded p-1 hover:bg-blue-100"><X className="h-3.5 w-3.5"/></button>
                          </div>
                          <p className="ft-notification-message break-all">{exportFile.name}</p>
                          <p className="ft-notification-message">Se o download não iniciou, utilize os links abaixo.</p>
                          <div className="flex flex-wrap gap-3">
                            <a href={exportFile.url} download={exportFile.name}
                              className="ft-notification-link inline-flex items-center gap-1 font-bold">
                              <Download className="h-3.5 w-3.5"/> Baixar arquivo
                            </a>
                            {exportFile.type==='application/pdf'&&(
                              <a href={exportFile.url} target="_blank" rel="noopener noreferrer"
                                className="ft-notification-link inline-flex items-center gap-1 font-bold">
                                <ExternalLink className="h-3.5 w-3.5"/> Abrir PDF
                              </a>
                            )}
                          </div>
                        </div>
                      </div>
                    )}
                    {notifications.length === 0&&!exportFile ? (
                      <div className="p-6 text-center text-sm text-slate-700">Nenhuma notificação no momento.</div>
                    ) : (
                      filteredNotifications.map((n) => {
                        const targetTask = tasks.find((t) => t.id === n.taskId);
                        return (
                          <div
                            key={n.id}
                            className={`ft-notification-item p-3 transition flex gap-3 ${n.read ? 'bg-white' : 'bg-indigo-50 font-medium'}`}
                          >
                            <div className="mt-0.5">
                              {n.severity === 'error' && (
                                <AlertTriangle className="w-4 h-4 text-rose-600 shrink-0" />
                              )}
                              {n.severity === 'warning' && (
                                <Clock className="w-4 h-4 text-amber-500 shrink-0" />
                              )}
                              {n.severity === 'info' && (
                                <Info className="w-4 h-4 text-blue-500 shrink-0" />
                              )}
                              {n.severity === 'success' && (
                                <CheckCircle2 className="w-4 h-4 text-emerald-500 shrink-0" />
                              )}
                            </div>
                            <div className="flex-1 text-xs">
                              <div className="flex items-center justify-between">
                                <span className={`ft-notification-title font-semibold ${n.severity === 'error' ? 'text-rose-800' : 'text-slate-900'}`}>
                                  {n.title}
                                </span>
                                {n.pinned ? (
                                  <span title="Alerta ativo até a correção do problema"
                                    className="ft-notification-active text-[10px] font-extrabold text-rose-800">Ativo</span>
                                ) : !n.read && (
                                  <button
                                    onClick={() => onMarkNotificationAsRead(n.id)}
                                    className="ft-notification-read text-[10px] text-slate-600 hover:text-slate-900 cursor-pointer"
                                  >
                                    Lida
                                  </button>
                                )}
                              </div>
                              <p className="ft-notification-message text-slate-700 mt-0.5 leading-relaxed">{n.message}</p>
                              {targetTask && (
                                <button
                                  onClick={() => {
                                    onOpenTask(targetTask);
                                    setShowNotifications(false);
                                  }}
                                  className="ft-notification-link mt-1 inline-flex items-center gap-1 text-[11px] text-indigo-700 hover:text-indigo-900 font-semibold cursor-pointer"
                                >
                                  Ver processo <ExternalLink className="w-3 h-3" />
                                </button>
                              )}
                            </div>
                          </div>
                        );
                      })
                    )}
                  </div>
                </div>
              )}
            </div>
    {searchOpen&&<div className="ft-dock-search-overlay" onPointerDown={e=>{if(e.target===e.currentTarget)closeSearch();}}><div ref={searchContainerRef} className="ft-dock-search-dialog relative w-full max-w-xl rounded-xl border border-slate-500 bg-slate-950 p-3 text-white shadow-2xl" role="dialog" aria-label="Pesquisa global"
            onKeyDown={event=>{if(event.key==='Escape'&&showSearchDropdown){event.stopPropagation();closeSearch();}}}>
            <div className="flex items-center justify-between pb-2"><strong>Pesquisa global</strong><button type="button" aria-label="Fechar pesquisa" onClick={closeSearch}><X size={18}/></button></div><div className="relative">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
              <input
                ref={searchInput}
                aria-label="Pesquisa global"
                type="text"
                value={searchQuery}
                onChange={(e) => {
                  onSearchChange(e.target.value);
                  setShowSearchDropdown(true);
                }}
                onFocus={() => setShowSearchDropdown(true)}
                onKeyDown={event=>{if(event.key==='Enter'){event.preventDefault();rememberSearch(searchQuery);if(filteredQuickTasks.length===0&&matchingCommands.length===1){matchingCommands[0].run();closeSearch();}else if(filteredQuickTasks.length===1&&matchingCommands.length===0){onOpenTask(filteredQuickTasks[0]);closeSearch();}else setShowSearchDropdown(true);}}}
                placeholder="Pesquisar processos ou comandos · Ctrl+K"
                className="w-full pl-9 pr-8 py-2 text-sm bg-slate-900 border border-slate-500 rounded-lg text-white placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-transparent transition"
              />
              {searchQuery && (
                <button
                  onClick={() => {
                    rememberSearch(searchQuery);
                    onSearchChange('');
                    setShowSearchDropdown(true);
                  }}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-white"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </div>

            {showSearchDropdown && (searchQuery.trim()||searchHistory.length>0) && (
              <div className="ft-quick-search-panel relative mt-2 rounded-lg shadow-xl z-50 overflow-hidden" role="region" aria-label="Resultados da pesquisa instantânea">
                <div className="ft-quick-search-header px-3 py-2 text-xs font-semibold border-b flex justify-between items-center">
                  <span>{searchQuery.trim()?`Resultados instantâneos (${filteredQuickTasks.length+matchingCommands.length})`:'Pesquisa instantânea'}</span>
                  <button
                    type="button"
                    onClick={closeSearch}
                    className="ft-quick-search-close"
                  >
                    Fechar
                  </button>
                </div>
                {searchHistory.length>0&&<div className="ft-quick-search-meta border-b border-slate-600 px-3 py-2 text-xs">
                  <p className="mb-1 font-semibold">Últimas pesquisas</p>
                  <ul className="flex flex-wrap gap-1">
                    {searchHistory.map(query=><li key={query} className="min-w-0 max-w-full">
                      <button type="button" className="ft-quick-search-close max-w-full truncate rounded border border-slate-500 px-2 py-1"
                        title={query} onClick={()=>{rememberSearch(query);onSearchChange(query);}}>{query}</button>
                    </li>)}
                  </ul>
                </div>}
                {matchingCommands.length>0&&<div className="border-b border-slate-600 p-2"><p className="text-xs font-bold">Funcionalidades e comandos</p>{matchingCommands.map(c=><button key={c.id} className="ft-quick-search-task block w-full rounded p-2 text-left text-xs" onClick={()=>{c.run();closeSearch();}}>{c.label}</button>)}</div>}
                {searchQuery.trim()&&(filteredQuickTasks.length === 0 ? (
                  <div className="ft-quick-search-empty p-4 text-xs text-center">
                    Nenhum processo encontrado para "{searchQuery}"
                  </div>
                ) : (
                  <div className="ft-quick-search-results max-h-72 overflow-y-auto">
                    {filteredQuickTasks.map((t) => (
                      <button
                        key={t.id}
                        type="button"
                        onClick={() => {
                          onOpenTask(t);
                          closeSearch();
                        }}
                        className="ft-quick-search-task w-full text-left p-3 transition flex items-start justify-between gap-3"
                      >
                        <div className="min-w-0">
                          <div className="flex min-w-0 items-baseline gap-2">
                            <span className="ft-quick-search-process-id shrink-0 whitespace-nowrap text-xs font-mono font-bold">{t.processNumber}</span>
                            <span className="ft-quick-search-taskname min-w-0 truncate text-xs font-medium">{t.taskName}</span>
                          </div>
                          <p className="ft-quick-search-meta text-xs mt-0.5">
                            {t.clientName} • {t.enterprise} ({t.quadra}/{t.lote})
                            <br/>Etapa: <strong>{stageNames.get(t.currentStageId)||'Etapa não localizada'}</strong>
                          </p>
                        </div>
                        <span className="ft-quick-search-assignee text-[11px] px-2 py-0.5 rounded shrink-0">
                          {t.currentAssignee}
                        </span>
                      </button>
                    ))}
                  </div>
                ))}
              </div>
            )}
          </div></div>}
  </>;
};
