import React, { useState } from 'react';
import { Clock3, MapPin, UsersRound, X } from 'lucide-react';
import type { User } from '../types';
import { useOnlinePresence } from '../services/onlinePresence';
import { presenceLocationLabel } from '../utils/presenceLocation';
import type { PresenceLocation } from '../utils/presenceLocation';

export function OnlineUsersPanel({ currentUser, location }: { currentUser: User; location: PresenceLocation }) {
  const [open, setOpen] = useState(false);
  const { users, ready, error } = useOnlinePresence(currentUser, location);

  return (
    <div className="relative">
      <button
        type="button"
        aria-label={error ? 'Status de usuários indisponível' : `Ver usuários online: ${users.length}`}
        aria-expanded={open}
        aria-controls="flowtask-online-users"
        title="Usuários online"
        onClick={() => setOpen(value => !value)}
        className="flex items-center gap-1.5 rounded-lg border border-slate-600/70 bg-slate-900/80 px-2.5 py-2 text-xs font-semibold text-slate-100 shadow-sm backdrop-blur-md hover:border-indigo-400/70 hover:bg-slate-800 focus-visible:outline focus-visible:outline-2 focus-visible:outline-indigo-500"
      >
        <UsersRound className="h-4 w-4 text-indigo-400" aria-hidden="true" />
        <span className="hidden sm:inline">Online</span>
        <span className={`rounded-full px-1.5 py-0.5 text-[11px] font-bold tabular-nums ${error ? 'bg-amber-400/15 text-amber-200' : 'bg-emerald-400/15 text-emerald-200'}`}>
          {error || !ready ? '—' : users.length}
        </span>
      </button>

      {open && (
        <section
          id="flowtask-online-users"
          aria-label="Usuários online do FLOWTASK"
          className="absolute right-0 top-full z-[70] mt-2 w-[min(82vw,340px)] overflow-hidden rounded-xl border border-slate-600/70 bg-slate-950/95 text-slate-100 shadow-2xl shadow-black/50 backdrop-blur-xl"
        >
          <div className="flex items-center justify-between border-b border-slate-700/70 bg-slate-800/70 px-4 py-3">
            <div className="flex items-center gap-2">
              <span className="h-2.5 w-2.5 rounded-full bg-emerald-500" aria-hidden="true" />
              <h2 className="text-sm font-bold">Usuários online</h2>
              {ready && !error && <span className="rounded-full bg-emerald-400/15 px-2 py-0.5 text-[11px] font-semibold text-emerald-200">{users.length}</span>}
            </div>
            <button type="button" onClick={() => setOpen(false)} aria-label="Fechar usuários online" className="rounded-md p-1 text-slate-300 hover:bg-slate-700 hover:text-white">
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
          <div className="max-h-72 overflow-y-auto">
            {error
              ? <p role="status" className="p-4 text-xs leading-5 text-amber-200">{error}</p>
              : !ready
                ? <p role="status" className="p-4 text-xs text-slate-300">Consultando usuários conectados...</p>
                : users.length === 0
                  ? <p className="p-4 text-xs text-slate-300">Nenhuma atividade recente identificada.</p>
                  : users.map(user => (
                    <div key={user.uid} className="flex items-center gap-3 border-b border-slate-700/60 px-4 py-3 hover:bg-slate-800/55 last:border-0">
                      <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-indigo-400/20 text-xs font-bold text-indigo-200 ring-1 ring-indigo-300/20">
                        {user.name.trim().charAt(0).toUpperCase() || 'U'}
                      </span>
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-xs font-semibold">{user.name}{user.uid === currentUser.id && <span className="ml-1 font-normal text-slate-400">(você)</span>}</p>
                        <p className="truncate text-[11px] text-slate-300">{user.department} · {user.role}</p>
                        <p className="mt-1 flex items-start gap-1 text-[11px] font-medium leading-4 text-indigo-300">
                          <MapPin className="mt-0.5 h-3 w-3 shrink-0" aria-hidden="true" />
                          <span>{presenceLocationLabel(user.location)}{user.location && !user.isVisible && <span className="font-normal text-slate-400"> · em segundo plano</span>}</span>
                        </p>
                      </div>
                      <span className="flex shrink-0 items-center gap-1 text-[11px] font-semibold text-emerald-300">
                        <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" aria-hidden="true" /> Online
                      </span>
                    </div>
                  ))
            }
          </div>
          <p className="flex items-center gap-1.5 border-t border-slate-700/70 bg-slate-900/60 px-4 py-2 text-[10px] leading-4 text-slate-300">
            <Clock3 className="h-3 w-3 shrink-0" aria-hidden="true" />
            A seção é compartilhada ao navegar. Presença estimada nos últimos 90 segundos; com várias abas, priorizamos a visível. Não indica alterações salvas.
          </p>
        </section>
      )}
    </div>
  );
}

