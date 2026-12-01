import {SeasonalOrnaments} from './SeasonalOrnaments';
import type {Season} from '../utils/seasonalThemes';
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
  season?: Season;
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
  currentUser,
  season,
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
  const [showUserMenu, setShowUserMenu] = useState(false);
  const [showPasswordChange,setShowPasswordChange]=useState(false);
  const [showNotifications, setShowNotifications] = useState(false);
  const notificationContainerRef = React.useRef<HTMLDivElement>(null);
  const [showSearchDropdown, setShowSearchDropdown] = useState(false);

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
    setShowSearchDropdown(false);
  },[rememberSearch,searchQuery]);
  React.useEffect(()=>{
    if(!showSearchDropdown)return;
    const closeOutside=(event:PointerEvent)=>{
      if(event.target instanceof Node&&!searchContainerRef.current?.contains(event.target))closeSearch();
    };
    document.addEventListener('pointerdown',closeOutside,true);
    return ()=>document.removeEventListener('pointerdown',closeOutside,true);
  },[showSearchDropdown,closeSearch]);
  const stageNames=new Map(stages.map(stage=>[stage.id,stage.name]));

  // Avisos críticos permanecem visíveis e não podem ser marcados como
  // resolvidos somente por um clique em "Marcar lidas".
  const unreadCount = notifications.filter(n=>!n.read).length+(exportFile?1:0);
  const acknowledgeableUnreadCount=notifications.filter(n=>!n.read&&!n.pinned).length;

  const filteredQuickTasks = searchQuery.trim()
    ? tasks.filter((t) => {
        const q = searchQuery.trim().toLowerCase();
        return (
          t.processNumber.toLowerCase().includes(q) ||
          (t.clientId||'').toLowerCase().includes(q) ||
          t.clientName.toLowerCase().includes(q) ||
          t.clientDoc.toLowerCase().includes(q) ||
          t.quadra.toLowerCase().includes(q) ||
          t.lote.toLowerCase().includes(q) ||
          t.taskName.toLowerCase().includes(q) ||
          t.enterprise.toLowerCase().includes(q)
        );
      }).slice(0, 5)
    : [];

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

  return (
    <header className="flowtask-topbar sticky top-0 z-30 ml-16 lg:ml-56 bg-white/95 border-b border-slate-200 text-slate-800 shadow-sm">
      <div className="w-full px-4 sm:px-6">
        <div className="flex items-center justify-between h-16 gap-4">
          <div ref={searchContainerRef} className="relative flex-1 max-w-xl hidden md:block"
            onKeyDown={event=>{if(event.key==='Escape'&&showSearchDropdown){event.stopPropagation();closeSearch();}}}>
            <div className="relative">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => {
                  onSearchChange(e.target.value);
                  setShowSearchDropdown(true);
                }}
                onFocus={() => setShowSearchDropdown(true)}
                onKeyDown={event=>{if(event.key==='Enter')rememberSearch(searchQuery);}}
                placeholder="Pesquisar processos, clientes, obras ou documentos..."
                className="w-full pl-9 pr-8 py-2 text-sm bg-white border border-slate-200 rounded-lg text-slate-800 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-transparent transition"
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
              <div className="ft-quick-search-panel absolute top-full left-0 right-0 mt-1 rounded-lg shadow-xl z-50 overflow-hidden" role="region" aria-label="Resultados da pesquisa instantânea">
                <div className="ft-quick-search-header px-3 py-2 text-xs font-semibold border-b flex justify-between items-center">
                  <span>{searchQuery.trim()?`Resultados instantâneos (${filteredQuickTasks.length})`:'Pesquisa instantânea'}</span>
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
          </div>

          <div className="flex items-center gap-2.5">
            <button
              onClick={onOpenNewTask}
              className="flex items-center gap-1.5 px-3.5 py-2 text-xs sm:text-sm font-semibold rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white shadow-sm transition active:scale-95 cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              <span className="hidden sm:inline">Nova Tarefa</span>
              {season && <SeasonalOrnaments season={season} placement="button" />}
            </button>

            <OnlineUsersPanel currentUser={currentUser} location={presenceLocation} />

            <div ref={notificationContainerRef} className="relative">
              <button
                type="button"
                aria-label="Abrir ou fechar Central de Notificações"
                aria-expanded={showNotifications}
                onClick={() => setShowNotifications(!showNotifications)}
                className="relative p-2 rounded-lg text-slate-600 hover:text-blue-700 hover:bg-blue-50 transition cursor-pointer"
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
                <div className="ft-notification-panel absolute right-0 mt-2 w-80 sm:w-96 rounded-xl border border-slate-300 bg-white text-slate-900 shadow-2xl z-50 overflow-hidden" role="region" aria-label="Alertas de SLA e notificações">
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

                  <div className="max-h-80 overflow-y-auto divide-y divide-slate-100">
                    {exportFile && (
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
                      notifications.map((n) => {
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

            <div className="relative">
              <button
                onClick={() => setShowUserMenu(!showUserMenu)}
                className="flex items-center gap-2 p-1.5 rounded-lg hover:bg-slate-100 transition text-left cursor-pointer border border-transparent hover:border-slate-700"
              >
                <img
                  src={currentUser.avatar||'data:image/svg+xml,%3Csvg xmlns="http://www.w3.org/2000/svg" width="48" height="48"%3E%3Crect width="48" height="48" rx="24" fill="%2315355f"/%3E%3Ctext x="24" y="30" text-anchor="middle" fill="white" font-size="18"%3EU%3C/text%3E%3C/svg%3E'}
                  alt={currentUser.name}
                  className="w-8 h-8 rounded-full object-cover ring-2 ring-indigo-500/50"
                />
                <div className="hidden lg:block text-xs">
                  <div className="font-semibold text-slate-900 leading-tight flex items-center gap-1">
                    {currentUser.name}
                    <ChevronDown className="w-3 h-3 text-slate-400" />
                  </div>
                  <div className="text-[11px] text-slate-400 leading-none mt-0.5 flex items-center gap-1">
                    <span className="truncate max-w-[120px]">{currentUser.role}</span>
                  </div>
                </div>
              </button>

              {showUserMenu && (
                <div className="ft-account-menu absolute right-0 mt-2 w-72 border rounded-xl shadow-2xl z-50 p-2">
                  <div className="ft-account-menu-heading px-3 py-2 border-b">
                    <div className="ft-account-menu-title text-xs font-semibold uppercase tracking-wider">
                      Minha conta
                    </div>
                    <p className="ft-account-menu-muted text-[11px] mt-0.5">
                      Sessão autenticada. O perfil é definido pelo administrador.
                    </p>
                  </div>
                  <div className="py-1">
                    {[currentUser].map((user) => (
                      <button
                        key={user.id}
                        onClick={() => {

                          setShowUserMenu(false);
                        }}
                        className={`w-full flex items-center justify-between p-2 rounded-lg text-left text-xs transition cursor-pointer ${
                          user.id === currentUser.id
                            ? 'ft-account-menu-selected font-semibold'
                            : 'ft-account-menu-option'
                        }`}
                      >
                        <div className="flex items-center gap-2.5">
                          <img
                            src={user.avatar||'data:image/svg+xml,%3Csvg xmlns="http://www.w3.org/2000/svg" width="32" height="32"%3E%3Crect width="32" height="32" fill="%2315355f"/%3E%3C/svg%3E'}
                            alt={user.name}
                            className="w-7 h-7 rounded-full object-cover"
                          />
                          <div>
                            <div className="ft-account-menu-name text-xs font-medium">{user.name}</div>
                            <div className="ft-account-menu-muted text-[10px]">{user.department}</div>
                          </div>
                        </div>
                        <span
                          className={`text-[10px] font-semibold px-2 py-0.5 rounded border ${getRoleBadgeColor(
                            user.role
                          )}`}
                        >
                          {user.role}
                        </span>
                      </button>
                    ))}
                  </div>
                  {usernameFromAuthEmail(auth.currentUser?.email)&&<button type="button" onClick={()=>{setShowUserMenu(false);setShowPasswordChange(true);}} className="w-full rounded-lg p-2 text-left text-sm font-semibold text-blue-700 hover:bg-blue-50">Alterar minha senha</button>}
                  <button onClick={()=>void exitAccount()} className="ft-account-menu-logout w-full rounded-lg p-2 text-left text-sm font-bold">Sair da conta</button>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
      {showPasswordChange&&<UsernamePasswordModal onClose={()=>setShowPasswordChange(false)}/>}
      {season && <SeasonalOrnaments season={season} placement="header" />}
    </header>
  );
};


