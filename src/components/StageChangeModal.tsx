import {SearchableSelect} from './SearchableSelect';
import {PaymentStageFields} from './PaymentStageFields';
import {needsPaymentStageDetails,validatePaymentStageDetails} from '../utils/paymentStageHandoff';
import type {PaymentStageDetails} from '../utils/paymentStageHandoff';
import React, { useState } from 'react';
import {
  X,
  Clock,
  AlertTriangle,
} from 'lucide-react';
import { ProcessTask, Stage, User as UserType } from '../types';
import { calculateProcessSLA, isTaskSlaExempt, isStageAfterApproval, isTaskClosed, formatDuration, formatDateTime } from '../utils/sla';

interface StageChangeModalProps {
  task: ProcessTask;
  stages: Stage[];
  users: UserType[];
  currentUser: UserType;
  now: Date;
  onClose: () => void;
  onConfirmStageChange: (
    newStageId: string,
    reason: string,
    comment: string,
    newAssigneeName?: string,
    paymentDetails?: PaymentStageDetails
  ) => boolean;
}

export const StageChangeModal: React.FC<StageChangeModalProps> = ({
  task,
  stages,
  users,
  currentUser,
  now,
  onClose,
  onConfirmStageChange,
}) => {
  const currentStage = stages.find((s) => s.id === task.currentStageId);
  const sla = calculateProcessSLA(task, stages, now);
  const currentHasSla = !isTaskSlaExempt(task, stages);

  const [selectedStageId, setSelectedStageId] = useState<string>(
    stages.find((s) => s.order === (currentStage?.order || 0) + 1)?.id || stages[0].id
  );
  const [reason, setReason] = useState('');
  const [comment, setComment] = useState('');
  const [reassign, setReassign] = useState(false);
  const [newAssignee, setNewAssignee] = useState(task.currentAssignee);
  const [error, setError] = useState('');
  const [paymentDetails,setPaymentDetails]=useState<PaymentStageDetails>({
    paymentDate:task.paymentDate||'',
    paymentProcessNumber:task.paymentProcessNumber||'',
  });

  const nextStageObj = stages.find((s) => s.id === selectedStageId);
  const requestPaymentDetails=needsPaymentStageDetails(task.currentStageId,nextStageObj);
  const nextHasSla = !isStageAfterApproval(selectedStageId, stages) && !isTaskClosed(selectedStageId, stages);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!reason.trim()) {
      setError('O motivo da alteração de etapa é obrigatório para fins de registro e auditoria.');
      return;
    }

    if(requestPaymentDetails){
      const validationError=validatePaymentStageDetails(paymentDetails);
      if(validationError){setError(validationError);return;}
    }
    const confirmed=onConfirmStageChange(
      selectedStageId,
      reason.trim(),
      comment.trim(),
      reassign ? newAssignee : undefined,
      requestPaymentDetails?paymentDetails:undefined
    );
    if(confirmed)onClose();
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/80 backdrop-blur-xs flex items-center justify-center p-3 sm:p-4 overflow-y-auto">
      <div className="ft-stage-change-modal bg-white rounded-2xl shadow-2xl border border-slate-200 w-full max-w-xl overflow-hidden my-auto">
        <div className="p-4 sm:p-5 border-b border-slate-200 bg-slate-900 text-white flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-indigo-600 flex items-center justify-center">
              <Clock className="w-4 h-4 text-white" />
            </div>
            <div>
              <h3 className="text-base font-black tracking-tight">
                Mudar Etapa & Registrar Tempo
              </h3>
              <p className="text-xs text-slate-300">
                Processo: <strong className="font-mono text-indigo-400">{task.processNumber}</strong>
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 transition cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-5 space-y-4">
          <div className="bg-slate-50 p-3.5 rounded-xl border border-slate-200 space-y-2">
            <div className="text-[11px] font-bold text-slate-500 uppercase tracking-wider">
              Etapa Atual a Ser Encerrada
            </div>
            <div className="flex items-center justify-between">
              <div>
                <span className="text-sm font-bold text-slate-900">{currentStage?.name}</span>
                <div className="text-[11px] text-slate-500 mt-0.5">
                  Iniciado em: {formatDateTime(task.currentStageStartedAt)}
                </div>
              </div>
              <div className="text-right">
                <span className={`inline-block px-2.5 py-1 rounded text-xs font-bold border ${sla.badgeClass}`}>
                  {currentHasSla ? (sla.isOverdue ? `PRAZO VENCIDO (${sla.formattedDelay})` : sla.formattedRemaining) : 'Sem cobrança de SLA'}
                </span>
                <div className="text-[10px] text-slate-400 mt-0.5">
                  Tempo total: {formatDuration(Date.now() - new Date(task.currentStageStartedAt).getTime())}
                </div>
              </div>
            </div>
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">
              Selecione a Nova Etapa do Processo *
            </label>
            <SearchableSelect
              value={selectedStageId}
              onChange={(e) => setSelectedStageId(e.target.value)}
              className="ft-stage-change-field w-full text-xs p-2.5 bg-white border border-slate-300 rounded-lg focus:ring-2 focus:ring-indigo-500 font-bold text-slate-900"
            >
              {stages.map((stage) => (
                <option key={stage.id} value={stage.id} disabled={stage.id === task.currentStageId}>
                  {stage.order}. {stage.name} {stage.id === task.currentStageId ? '(Etapa Atual)' : ''}
                </option>
              ))}
            </SearchableSelect>
          </div>

          <div className="p-3 bg-indigo-50/80 border border-indigo-200 rounded-xl text-xs text-indigo-900 flex items-start gap-2.5">
            <Clock className="w-4 h-4 text-indigo-600 shrink-0 mt-0.5" />
            <div className="text-[11px] leading-relaxed">
              <strong>{nextHasSla ? 'Novo SLA de 48 horas:' : 'Registro de tempo da etapa:'}</strong> Ao confirmar, o tempo da etapa "{currentStage?.name}" será registrado
              {currentHasSla ? (sla.isOverdue ? ' com atraso.' : ' dentro do prazo.') : ', sem aferição de vencimento.'}
              {nextHasSla ? <> Uma contagem regressiva de <strong>48:00:00</strong> será iniciada para "{nextStageObj?.name}".</> : <> A etapa "{nextStageObj?.name}" terá seu tempo registrado, sem SLA nem vencimento automático.</>}
            </div>
          </div>

          {requestPaymentDetails&&<PaymentStageFields value={paymentDetails} onChange={value=>{setPaymentDetails(value);setError('');}}/>}

          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">
              Motivo da Alteração de Etapa *
            </label>
            <input
              type="text"
              value={reason}
              onChange={(e) => {
                setReason(e.target.value);
                setError('');
              }}
              placeholder="Ex: Documentação conferida e aprovada sem divergências..."
              className="ft-stage-change-field w-full text-xs p-2.5 bg-white border border-slate-300 rounded-lg focus:ring-2 focus:ring-indigo-500 text-slate-900 placeholder:text-slate-500"
              required
            />
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">
              Comentário / Observação Técnica (Opcional)
            </label>
            <textarea
              value={comment}
              onChange={(e) => setComment(e.target.value)}
              placeholder="Notas adicionais para a próxima etapa..."
              rows={2}
              className="ft-stage-change-field w-full text-xs p-2.5 bg-white border border-slate-300 rounded-lg text-slate-900 placeholder:text-slate-500"
            />
          </div>

          <div className="pt-2 border-t border-slate-200 space-y-2">
            <label className="flex items-center gap-2 text-xs font-semibold text-slate-700 cursor-pointer">
              <input
                type="checkbox"
                checked={reassign}
                onChange={(e) => setReassign(e.target.checked)}
                className="rounded text-indigo-600 focus:ring-indigo-500"
              />
              <span>Transferir a responsabilidade para outro membro da equipe</span>
            </label>

            {reassign && (
              <div className="pl-5 pt-1">
                <SearchableSelect
                  value={newAssignee}
                  onChange={(e) => setNewAssignee(e.target.value)}
                  className="ft-stage-change-field w-full text-xs p-2 bg-white border border-slate-300 rounded-lg text-slate-900"
                >
                  {users.map((u) => (
                    <option key={u.id} value={u.name}>
                      {u.name} ({u.department})
                    </option>
                  ))}
                </SearchableSelect>
              </div>
            )}
          </div>

          {error && (
            <p className="text-xs font-bold text-rose-600 flex items-center gap-1">
              <AlertTriangle className="w-3.5 h-3.5" />
              {error}
            </p>
          )}

          <div className="pt-3 border-t border-slate-200 flex items-center justify-between">
            <span className="text-[11px] text-slate-400">
              Operador: <strong>{currentUser.name}</strong>
            </span>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={onClose}
                className="px-3.5 py-2 text-xs font-semibold text-slate-600 hover:text-slate-900 cursor-pointer"
              >
                Cancelar
              </button>
              <button
                type="submit"
                className="px-5 py-2 text-xs font-bold bg-indigo-600 hover:bg-indigo-700 text-white rounded-lg shadow-md transition active:scale-95 cursor-pointer"
              >
                {nextHasSla ? 'Confirmar Transição & Iniciar SLA' : 'Confirmar Transição & Registrar Tempo'}
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
};
