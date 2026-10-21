import React, { useState } from 'react';
import { ShieldCheck, Search } from 'lucide-react';
import type {AuditEvent} from '../services/sharedAudit';
import { ProcessTask, AuditLogEntry } from '../types';
import { formatDateTime } from '../utils/sla';

interface AuditLogViewProps {
  tasks: ProcessTask[];
  sharedEvents?: AuditEvent[];
}

export const AuditLogView: React.FC<AuditLogViewProps> = ({ tasks, sharedEvents=[] }) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [filterAction, setFilterAction] = useState('');

  const allLogs: (AuditLogEntry & { processNumber?: string; taskName?: string })[] = [];
  tasks.forEach((t) => {
    t.auditLogs.forEach((aud) => {
      allLogs.push({
        ...aud,
        processNumber: t.processNumber,
        taskName: t.taskName,
      });
    });
  });

  sharedEvents.forEach(event=>allLogs.push({...event,taskName:''}));
  allLogs.sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime());

  const filteredLogs = allLogs.filter((log) => {
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase();
      const match =
        (log.processNumber && log.processNumber.toLowerCase().includes(q)) ||
        (log.user && log.user.toLowerCase().includes(q)) ||
        (log.action && log.action.toLowerCase().includes(q)) ||
        (log.newValue && log.newValue.toLowerCase().includes(q)) ||
        (log.previousValue && log.previousValue.toLowerCase().includes(q));
      if (!match) return false;
    }
    if (filterAction && !log.action.toLowerCase().includes(filterAction.toLowerCase())) {
      return false;
    }
    return true;
  });

  return (
    <div className="space-y-4 pb-12">
      <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-xs">
        <div className="flex items-center gap-2">
          <ShieldCheck className="w-5 h-5 text-indigo-600" />
          <h1 className="text-xl font-black text-slate-900 tracking-tight">
            Auditoria Geral do Sistema
          </h1>
        </div>
        <p className="text-xs text-slate-500 mt-1">
          Rastreabilidade completa de todas as ações: Usuário, Data, Hora, Ação, Informação Anterior e Informação Nova.
        </p>

        <div className="mt-4 pt-3 border-t border-slate-100 grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div className="relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Buscar por usuário, ação, processo ou dado..."
              className="w-full pl-9 pr-3 py-2 text-xs bg-slate-50 border border-slate-300 rounded-lg focus:bg-white"
            />
          </div>

          <div>
            <select
              value={filterAction}
              onChange={(e) => setFilterAction(e.target.value)}
              className="w-full py-2 px-3 text-xs bg-slate-50 border border-slate-300 rounded-lg text-slate-800"
            >
              <option value="">Todas as Ações</option>
              <option value="Exclusão">Exclusão de Processo</option>
              <option value="Criação">Criação de Processo</option>
              <option value="Mudança de Etapa">Mudança de Etapa</option>
              <option value="Transferência">Transferência de Responsável</option>
              <option value="Aprovação">Decisões de Aprovação</option>
              <option value="Pagamento">Controle de Pagamento</option>
              <option value="Comentário">Comentários</option>
              <option value="Documento">Documentos & Versões</option>
              <option value="Pendência">Pendências</option>
            </select>
          </div>
        </div>
      </div>

      <div className="bg-white rounded-xl border border-slate-200 shadow-xs overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs border-collapse">
            <thead>
              <tr className="bg-slate-100/80 border-b border-slate-200 text-slate-700 font-bold uppercase text-[11px]">
                <th className="py-3 px-3.5">Data / Hora</th>
                <th className="py-3 px-3.5">Processo</th>
                <th className="py-3 px-3.5">Usuário Responsável</th>
                <th className="py-3 px-3.5">Ação Realizada</th>
                <th className="py-3 px-3.5">Informação Anterior</th>
                <th className="py-3 px-3.5">Nova Informação Registrada</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filteredLogs.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-12 text-center text-slate-400">
                    Nenhum registro de auditoria encontrado.
                  </td>
                </tr>
              ) : (
                filteredLogs.map((log) => (
                  <tr key={log.id} className="hover:bg-slate-50 transition">
                    <td className="py-3 px-3.5 font-mono text-[11px] text-slate-500 whitespace-nowrap">
                      {formatDateTime(log.timestamp)}
                    </td>
                    <td className="py-3 px-3.5 font-mono font-bold text-indigo-700 whitespace-nowrap">
                      {log.processNumber || '-'}
                    </td>
                    <td className="py-3 px-3.5 font-semibold text-slate-900 whitespace-nowrap">
                      {log.user}
                    </td>
                    <td className="py-3 px-3.5 whitespace-nowrap">
                      <span className="font-bold text-slate-800 bg-slate-100 px-2 py-0.5 rounded text-[11px]">
                        {log.action}
                      </span>
                    </td>
                    <td className="py-3 px-3.5 text-slate-500 max-w-[200px] truncate">
                      {log.previousValue || '-'}
                    </td>
                    <td className="py-3 px-3.5 text-slate-900 font-medium max-w-[300px] truncate" title={log.newValue || log.details}>
                      {log.newValue || log.details || '-'}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
