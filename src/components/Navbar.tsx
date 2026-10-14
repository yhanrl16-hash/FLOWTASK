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
  FileSpreadsheet,
} from 'lucide-react';
import { User, NotificationItem, ProcessTask } from '../types';

interface NavbarProps {
  currentUser: User;
  users: User[];
  onSelectUser: (user: User) => void;
  notifications: NotificationItem[];
  onMarkNotificationAsRead: (id: string) => void;
  onClearAllNotifications: () => void;
  onOpenNewTask: () => void;
  searchQuery: string;
  onSearchChange: (query: string) => void;
  tasks: ProcessTask[];
  onOpenTask: (task: ProcessTask) => void;
  onOpenGoogleSheets?: () => void;
  linkedSpreadsheetId?: string | null;
}

export const Navbar: React.FC<NavbarProps> = ({
  currentUser,
  users,
  onSelectUser,
  notifications,
  onMarkNotificationAsRead,
  onClearAllNotifications,
  onOpenNewTask,
  searchQuery,
  onSearchChange,
  tasks,
  onOpenTask,
  onOpenGoogleSheets,
  linkedSpreadsheetId,
}) => {
  const [showUserMenu, setShowUserMenu] = useState(false);
  const [showNotifications, setShowNotifications] = useState(false);
  const [showSearchDropdown, setShowSearchDropdown] = useState(false);

  const unreadCount = notifications.filter((n) => !n.read).length;

  const filteredQuickTasks = searchQuery.trim()
    ? tasks.filter((t) => {
        const q = searchQuery.toLowerCase();
        return (
          t.processNumber.toLowerCase().includes(q) ||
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
    <header className="sticky top-0 z-30 bg-slate-900 border-b border-slate-800 text-white shadow-md">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex items-center justify-between h-16 gap-4">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-gradient-to-tr from-blue-600 via-indigo-600 to-cyan-400 flex items-center justify-center shadow-lg shadow-indigo-500/20 font-black text-white text-xl tracking-wider">
              DF
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span className="font-bold text-lg text-white tracking-tight">DistratoFlow</span>
                <span className="text-[10px] font-semibold uppercase tracking-wider bg-indigo-500/30 text-indigo-300 border border-indigo-400/30 px-1.5 py-0.5 rounded">
                  SLA 48h
                </span>
              </div>
              <p className="text-xs text-slate-400 hidden sm:block">Gestão de Distratos, Acordos & Cancelamentos</p>
            </div>
          </div>

          <div className="relative flex-1 max-w-md hidden md:block">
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
                placeholder="Busca rápida: Processo, Cliente, CPF, Quadra, Lote..."
                className="w-full pl-9 pr-8 py-2 text-sm bg-slate-800/90 border border-slate-700 rounded-lg text-white placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-transparent transition"
              />
              {searchQuery && (
                <button
                  onClick={() => {
                    onSearchChange('');
                    setShowSearchDropdown(false);
                  }}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-white"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </div>

            {showSearchDropdown && searchQuery.trim() && (
              <div className="absolute top-full left-0 right-0 mt-1 bg-slate-800 border border-slate-700 rounded-lg shadow-2xl z-50 overflow-hidden">
                <div className="px-3 py-2 text-xs font-semibold text-slate-400 border-b border-slate-700 bg-slate-800/80 flex justify-between items-center">
                  <span>Resultados instantâneos ({filteredQuickTasks.length})</span>
                  <button
                    onClick={() => setShowSearchDropdown(false)}
                    className="text-slate-400 hover:text-white"
                  >
                    Fechar
                  </button>
                </div>
                {filteredQuickTasks.length === 0 ? (
                  <div className="p-4 text-xs text-slate-400 text-center">
                    Nenhum processo encontrado para "{searchQuery}"
                  </div>
                ) : (
                  <div className="max-h-72 overflow-y-auto divide-y divide-slate-700/60">
                    {filteredQuickTasks.map((t) => (
                      <button
                        key={t.id}
                        onClick={() => {
                          onOpenTask(t);
                          setShowSearchDropdown(false);
                        }}
                        className="w-full text-left p-3 hover:bg-slate-700/70 transition flex items-start justify-between gap-3 text-slate-200"
                      >
                        <div>
                          <div className="flex items-center gap-2">
                            <span className="text-xs font-mono font-bold text-indigo-400">{t.processNumber}</span>
                            <span className="text-xs font-medium text-white line-clamp-1">{t.taskName}</span>
                          </div>
                          <p className="text-xs text-slate-400 mt-0.5">
                            {t.clientName} • {t.enterprise} ({t.quadra}/{t.lote})
                          </p>
                        </div>
                        <span className="text-[11px] bg-slate-700 text-slate-300 px-2 py-0.5 rounded shrink-0">
                          {t.currentAssignee}
                        </span>
                      </button>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>

          <div className="flex items-center gap-2.5">
            {onOpenGoogleSheets && (
              <button
                type="button"
                onClick={onOpenGoogleSheets}
                className="flex items-center gap-1.5 px-3 py-2 text-xs font-bold rounded-lg bg-emerald-700/80 hover:bg-emerald-600 text-white border border-emerald-500/40 shadow-xs transition active:scale-95 cursor-pointer"
                title="Google Sheets & Gerenciamento de Dados do Zero"
              >
                <FileSpreadsheet className="w-4 h-4 text-emerald-300" />
                <span className="hidden sm:inline">Google Sheets</span>
                {linkedSpreadsheetId && (
                  <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" title="Planilha vinculada" />
                )}
              </button>
            )}

            <button
              onClick={onOpenNewTask}
              className="flex items-center gap-1.5 px-3.5 py-2 text-xs sm:text-sm font-semibold rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white shadow-sm transition active:scale-95 cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              <span className="hidden sm:inline">Nova Tarefa</span>
            </button>

            <div className="relative">
              <button
                onClick={() => setShowNotifications(!showNotifications)}
                className="relative p-2 rounded-lg text-slate-300 hover:text-white hover:bg-slate-800 transition cursor-pointer"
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
                <div className="absolute right-0 mt-2 w-80 sm:w-96 bg-white text-slate-900 border border-slate-200 rounded-xl shadow-2xl z-50 overflow-hidden">
                  <div className="px-4 py-3 bg-slate-50 border-b border-slate-200 flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <Bell className="w-4 h-4 text-indigo-600" />
                      <span className="text-sm font-bold text-slate-800">Alertas de SLA & Notificações</span>
                    </div>
                    {unreadCount > 0 && (
                      <button
                        onClick={onClearAllNotifications}
                        className="text-xs text-indigo-600 hover:text-indigo-800 font-medium cursor-pointer"
                      >
                        Marcar lidas
                      </button>
                    )}
                  </div>

                  <div className="max-h-80 overflow-y-auto divide-y divide-slate-100">
                    {notifications.length === 0 ? (
                      <div className="p-6 text-center text-sm text-slate-500">Nenhuma notificação no momento.</div>
                    ) : (
                      notifications.map((n) => {
                        const targetTask = tasks.find((t) => t.id === n.taskId);
                        return (
                          <div
                            key={n.id}
                            className={`p-3 transition flex gap-3 ${n.read ? 'bg-white opacity-80' : 'bg-indigo-50/40 font-medium'}`}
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
                                <span className={`font-semibold ${n.severity === 'error' ? 'text-rose-700' : 'text-slate-800'}`}>
                                  {n.title}
                                </span>
                                {!n.read && (
                                  <button
                                    onClick={() => onMarkNotificationAsRead(n.id)}
                                    className="text-[10px] text-slate-400 hover:text-slate-700 cursor-pointer"
                                  >
                                    Lida
                                  </button>
                                )}
                              </div>
                              <p className="text-slate-600 mt-0.5 leading-relaxed">{n.message}</p>
                              {targetTask && (
                                <button
                                  onClick={() => {
                                    onOpenTask(targetTask);
                                    setShowNotifications(false);
                                  }}
                                  className="mt-1 inline-flex items-center gap-1 text-[11px] text-indigo-600 hover:text-indigo-800 font-semibold cursor-pointer"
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
                className="flex items-center gap-2 p-1.5 rounded-lg hover:bg-slate-800 transition text-left cursor-pointer border border-transparent hover:border-slate-700"
              >
                <img
                  src={currentUser.avatar}
                  alt={currentUser.name}
                  className="w-8 h-8 rounded-full object-cover ring-2 ring-indigo-500/50"
                />
                <div className="hidden lg:block text-xs">
                  <div className="font-semibold text-white leading-tight flex items-center gap-1">
                    {currentUser.name}
                    <ChevronDown className="w-3 h-3 text-slate-400" />
                  </div>
                  <div className="text-[11px] text-slate-400 leading-none mt-0.5 flex items-center gap-1">
                    <span className="truncate max-w-[120px]">{currentUser.role}</span>
                  </div>
                </div>
              </button>

              {showUserMenu && (
                <div className="absolute right-0 mt-2 w-72 bg-white text-slate-900 border border-slate-200 rounded-xl shadow-2xl z-50 p-2">
                  <div className="px-3 py-2 border-b border-slate-100">
                    <div className="text-xs font-semibold text-slate-500 uppercase tracking-wider">
                      Simular Papel / Usuário
                    </div>
                    <p className="text-[11px] text-slate-400 mt-0.5">
                      Troque de perfil para testar permissões e visões:
                    </p>
                  </div>
                  <div className="py-1">
                    {users.map((user) => (
                      <button
                        key={user.id}
                        onClick={() => {
                          onSelectUser(user);
                          setShowUserMenu(false);
                        }}
                        className={`w-full flex items-center justify-between p-2 rounded-lg text-left text-xs transition cursor-pointer ${
                          user.id === currentUser.id
                            ? 'bg-indigo-50 text-indigo-900 font-semibold'
                            : 'hover:bg-slate-50 text-slate-700'
                        }`}
                      >
                        <div className="flex items-center gap-2.5">
                          <img
                            src={user.avatar}
                            alt={user.name}
                            className="w-7 h-7 rounded-full object-cover"
                          />
                          <div>
                            <div className="text-xs font-medium text-slate-900">{user.name}</div>
                            <div className="text-[10px] text-slate-500">{user.department}</div>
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
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </header>
  );
};
