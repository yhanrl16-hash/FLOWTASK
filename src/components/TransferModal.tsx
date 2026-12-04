import {WindowGlobe} from './holograms/WindowGlobe';
import {SearchableSelect} from './SearchableSelect';
import React, { useState } from 'react';
import { X, ArrowRightLeft, AlertTriangle } from 'lucide-react';
import { ProcessTask } from '../types';
import type { AccountProfile } from '../services/accessPolicy';
import type {WorkflowParticipant} from '../utils/workflowParticipants';

interface TransferModalProps {
  task: ProcessTask;
  users: AccountProfile[];
  participants: WorkflowParticipant[];
  currentUser: AccountProfile;
  onClose: () => void;
  onConfirmTransfer: (newAssigneeName: string, reason: string, participantId?: string,accountId?:string) => void;
}

export const TransferModal: React.FC<TransferModalProps> = ({
  task,
  users,
  participants,
  currentUser,
  onClose,
  onConfirmTransfer,
}) => {
  const [selectedUser, setSelectedUser] = useState('');
  const [reason, setReason] = useState('');
  const [error, setError] = useState('');

  const targetUserObj = selectedUser.startsWith('account:') ? users.find(u=>u.id===selectedUser.slice(8) && u.active!==false) : undefined;
  const targetParticipant = selectedUser.startsWith('participant:') ? participants.find(p=>p.id===selectedUser.slice(12) && p.active && !p.linkedUserId) : undefined;
  const target = targetUserObj || targetParticipant;
  const samePerson=(id:string,name:string)=>task.currentAssigneeId?task.currentAssigneeId===id:task.currentAssignee===name;
  const targetId=targetParticipant?'participant:'+targetParticipant.id:targetUserObj?.id||'';
  const isCurrent=Boolean(target&&samePerson(targetId,target.name));

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!target || isCurrent) { setError('Selecione outro responsável ativo para receber o processo.'); return; }
    if (!reason.trim()) {
      setError('A justificativa da transferência é obrigatória para fins de auditoria.');
      return;
    }

    onConfirmTransfer(target.name, reason.trim(), targetParticipant?.id,targetUserObj?.id);
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/80 backdrop-blur-xs flex items-center justify-center p-3 sm:p-4 overflow-y-auto">
      <div className="ft-globe-shell bg-white rounded-2xl shadow-2xl border border-slate-200 w-full max-w-lg overflow-hidden my-auto">
        <div className="p-4 sm:p-5 border-b border-slate-200 bg-slate-900 text-white flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-indigo-600 flex items-center justify-center">
              <ArrowRightLeft className="w-4 h-4 text-white" />
            </div>
            <div>
              <h3 className="text-base font-black tracking-tight">Transferir Tarefa / Responsável</h3>
              <p className="text-xs text-slate-300">
                Processo: <strong className="font-mono text-indigo-400">{task.processNumber}</strong>
              </p>
            </div>
          </div>
          <WindowGlobe/>
          <button
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 transition cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-5 space-y-4">
          <div className="bg-slate-50 p-3 rounded-xl border border-slate-200 text-xs">
            <span className="text-slate-500 font-bold uppercase text-[10px]">Responsável Atual:</span>
            <div className="font-bold text-slate-900 text-sm mt-0.5">{task.currentAssignee}</div>
            <div className="text-slate-500 text-[11px]">{task.department}</div>
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">
              Novo Responsável *
            </label>
            <SearchableSelect
              value={selectedUser}
              onChange={(e) => setSelectedUser(e.target.value)}
              className="w-full text-xs p-2.5 bg-slate-50 border border-slate-300 rounded-lg focus:bg-white focus:ring-2 focus:ring-indigo-500 font-semibold"
            >
              <option value="" disabled>Selecione um responsável</option>
              <optgroup label="Usuários com login">
              {users.filter(u => u.active !== false).map((u) => (
                <option key={u.id} value={"account:"+u.id} disabled={samePerson(u.id,u.name)}>
                  {u.name} — {u.jobTitle||'Cargo não informado'} — {u.department} ({u.role}) {samePerson(u.id,u.name) ? '(Atual)' : ''}
                </option>
              ))}
              </optgroup>
              <optgroup label="Participantes sem login">{participants.filter(p=>p.active && !p.linkedUserId).map(p=><option key={p.id} value={'participant:'+p.id} disabled={samePerson('participant:'+p.id,p.name)}>{p.name} — {p.jobTitle||'Cargo não informado'} — {p.department} (Sem login)</option>)}</optgroup>
            </SearchableSelect>
            {targetParticipant&&<p className="mt-1 text-xs text-amber-700">Este participante será registrado como responsável operacional, sem acesso ao FLOWTASK, notificações de conta ou permissões de aprovação.</p>}
            {target && (
              <p className="text-[11px] text-indigo-600 mt-1">
                O departamento será sincronizado automaticamente para "{target.department}".
              </p>
            )}
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">
              Motivo / Justificativa da Transferência *
            </label>
            <textarea
              value={reason}
              onChange={(e) => {
                setReason(e.target.value);
                setError('');
              }}
              placeholder="Ex: Férias do responsável anterior / Demanda redistribuída..."
              rows={3}
              className="w-full text-xs p-2.5 bg-slate-50 border border-slate-300 rounded-lg focus:bg-white focus:ring-2 focus:ring-indigo-500"
              required
            />
          </div>

          {error && (
            <p className="text-xs font-bold text-rose-600 flex items-center gap-1">
              <AlertTriangle className="w-3.5 h-3.5" />
              {error}
            </p>
          )}

          <div className="pt-3 border-t border-slate-200 flex items-center justify-end gap-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-xs font-semibold text-slate-600 hover:text-slate-900 cursor-pointer"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={!target || isCurrent}
              className="px-5 py-2 text-xs font-bold bg-indigo-600 hover:bg-indigo-700 text-white rounded-lg shadow-md transition active:scale-95 cursor-pointer"
            >
              Confirmar Transferência
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
