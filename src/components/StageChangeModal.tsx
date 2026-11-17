import {WindowGlobe} from './holograms/WindowGlobe';
import {stageTransitionSuggestion,isApprovalDestination} from '../utils/stageTransitionComment';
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
import { calculateProcessSLA, isTaskSlaExempt, isStageAfterApproval, isTaskClosed, isStageSlaEnabled, formatDateTime } from '../utils/sla';

interface StageChangeModalProps {
  task: ProcessTask;
  stages: Stage[];
  currentUser: UserType;
  now: Date;
  assigneeRulesWarning?: string;
  onClose: () => void;
  onConfirmStageChange: (
    newStageId: string,
    reason: string,
    comment: string,
    paymentDetails?: PaymentStageDetails
  ) => Promise<boolean>;
}

export const StageChangeModal: React.FC<StageChangeModalProps> = ({
  task,
  stages,
  currentUser,
  now,
  assigneeRulesWarning,
  onClose,
  onConfirmStageChange,
}) => {
  const currentStage = stages.find((s) => s.id === task.currentStageId);
  const sla = calculateProcessSLA(task, stages, now);
  const currentHasSla = !isTaskSlaExempt(task, stages);

  const [selectedStageId, setSelectedStageId] = useState<string>(
    [...stages].sort((a,b)=>a.order-b.order).find((s) => s.order > (currentStage?.order || 0))?.id ||
    stages.find(s=>s.id!==task.currentStageId)?.id || ''
  );
  // A mensagem fica no próprio campo editável. Alterações manuais não são sobrescritas.
  const [commentEdited,setCommentEdited]=useState(false);
  const [comment, setComment] = useState(() => {
    const initialStage=[...stages].sort((a,b)=>a.order-b.order).find(stage=>stage.order>(currentStage?.order||0))
      ||stages.find(stage=>stage.id!==task.currentStageId);
    return stageTransitionSuggestion(initialStage,task);
  });
  const [error, setError] = useState<{ message: string; transitionFailed?: boolean } | null>(null);
  const [saving,setSaving]=useState(false);
  const [paymentDetails,setPaymentDetails]=useState<PaymentStageDetails>({
    paymentDate:task.paymentDate||'',
    paymentProcessNumber:task.paymentProcessNumber||'',
  });

  const nextStageObj = stages.find((s) => s.id === selectedStageId);
  const requestPaymentDetails=needsPaymentStageDetails(task.currentStageId,nextStageObj);
  const nextHasSla = isStageSlaEnabled(selectedStageId,stages) && !isStageAfterApproval(selectedStageId, stages) && !isTaskClosed(selectedStageId, stages);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if(saving)return;
    if(!selectedStageId||selectedStageId===task.currentStageId||!nextStageObj){
      setError({ message: 'Escolha uma etapa de destino diferente da etapa atual.' });
      return;
    }
    if (!comment.trim()) {
      setError({ message: 'Informe o comentário de encaminhamento ou edite o texto sugerido.' });
      return;
    }
    if(requestPaymentDetails){
      const validationError=validatePaymentStageDetails(paymentDetails);
      if(validationError){setError({ message: validationError });return;}
    }
    setError(null);
    setSaving(true);
    try {
      const confirmed=await onConfirmStageChange(
        selectedStageId,
        comment.trim(),
        comment.trim(),
        requestPaymentDetails?paymentDetails:undefined
      );
      if(confirmed)onClose();
      else setError({
        message: 'O Firestore não confirmou a mudança de etapa. A etapa anterior foi preservada. Confira o aviso de sincronização e tente novamente.',
        transitionFailed: true,
      });
    } catch(error){
      setError({
        message: 'Falha ao confirmar a etapa: ' + (error instanceof Error ? error.message : String(error)),
        transitionFailed: true,
      });
    } finally {setSaving(false);}
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/80 backdrop-blur-xs flex items-center justify-center p-3 sm:p-4 overflow-y-auto">
      <div className="ft-stage-change-modal ft-globe-shell bg-white rounded-2xl shadow-2xl border border-slate-200 w-full max-w-xl overflow-hidden my-auto">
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
          <WindowGlobe/>
          <button
            onClick={onClose}
            disabled={saving}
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
                  Tempo útil: {sla.formattedElapsed}
                </div>
              </div>
            </div>
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">
              Onde este processo deve ficar? — Selecione a etapa de destino *
            </label>
            <SearchableSelect
              value={selectedStageId}
              onChange={(e) => {
                const destination=stages.find(stage=>stage.id===e.target.value);
                setSelectedStageId(e.target.value);
                if(!commentEdited)setComment(stageTransitionSuggestion(destination,task));
                setError(null);
              }}
              className="ft-stage-change-field w-full text-xs p-2.5 bg-white border border-slate-300 rounded-lg focus:ring-2 focus:ring-indigo-500 font-bold text-slate-900"
            >
              {[...stages].sort((a,b)=>a.order-b.order).map((stage) => (
                <option key={stage.id} value={stage.id} disabled={stage.id === task.currentStageId}>
                  {stage.order}. {stage.name} {stage.id === task.currentStageId ? '(Etapa Atual)' : ''}
                </option>
              ))}
            </SearchableSelect>
          </div>

          <p className="text-xs text-indigo-800">Você pode escolher qualquer etapa, inclusive retornar para uma anterior ou pular etapas. O processo será exibido nas abas configuradas para a etapa escolhida.</p>
          {nextStageObj&&<div role="status" className="rounded-lg border border-indigo-200 bg-indigo-50 p-3 text-xs font-semibold text-indigo-900">Destino: {nextStageObj.name} · Aba: {nextStageObj.sidebarGroup||'Processos'} · SLA: {nextHasSla?'48 horas úteis':'sem cobrança de SLA'}</div>}
          <div className="p-3 bg-indigo-50/80 border border-indigo-200 rounded-xl text-xs text-indigo-900 flex items-start gap-2.5">
            <Clock className="w-4 h-4 text-indigo-600 shrink-0 mt-0.5" />
            <div className="text-[11px] leading-relaxed">
              <strong>{nextHasSla ? 'Novo SLA de 48 horas úteis:' : 'Registro de tempo da etapa:'}</strong> Ao confirmar, o tempo da etapa "{currentStage?.name}" será registrado
              {currentHasSla ? (sla.isOverdue ? ' com atraso.' : ' dentro do prazo.') : ', sem aferição de vencimento.'}
              {nextHasSla ? <> Uma contagem regressiva de <strong>48 horas úteis</strong> será iniciada para "{nextStageObj?.name}".</> : <> A etapa "{nextStageObj?.name}" terá seu tempo registrado, sem SLA nem vencimento automático.</>}
            </div>
          </div>

          {requestPaymentDetails&&<PaymentStageFields value={paymentDetails} onChange={value=>{setPaymentDetails(value);setError(null);}}/>}

          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">
              Comentário / Observação Técnica (Editável) *
            </label>
            <textarea
              value={comment}
              onChange={(e) => {setComment(e.target.value);setCommentEdited(true);setError(null);}}
              placeholder="Comentário sugerido para encaminhamento, podendo acrescentar observações técnicas."
              rows={isApprovalDestination(nextStageObj)?8:3}
              required
              className="ft-stage-change-field w-full text-xs p-2.5 bg-white border border-slate-300 rounded-lg text-slate-900 placeholder:text-slate-500"
            />
            {commentEdited&&<button type="button" className="mt-2 rounded border border-indigo-200 px-2 py-1 text-xs font-semibold text-indigo-800 hover:bg-indigo-50" onClick={()=>{setComment(stageTransitionSuggestion(nextStageObj,task));setCommentEdited(false);setError(null);}}>Restaurar sugestão da etapa</button>}
            <p className="mt-1 text-[11px] text-slate-600">A sugestão aparece nesta caixa e pode ser editada. Na aprovação, categoria, prioridade, identificação e caminho (quando cadastrado) são sugeridos como observação técnica opcional.</p>
          </div>

          {assigneeRulesWarning&&<p role="alert" className="rounded-lg border border-amber-300 bg-amber-50 p-3 text-xs font-semibold text-amber-900">{assigneeRulesWarning}</p>}
          <p className="rounded-lg border border-indigo-200 bg-indigo-50 p-3 text-xs text-indigo-900">
            O responsável é definido em <strong>Configurações → Preferências administrativas → Processos</strong>,
            conforme o tipo deste processo. Transferências excepcionais continuam disponíveis na ação específica de transferência.
          </p>

          {error && (
            <p
              role="alert"
              className={`text-xs font-bold text-rose-600 flex items-center gap-1 ${error.transitionFailed ? 'ft-stage-transition-error rounded-lg px-3 py-2' : ''}`}
            >
              <AlertTriangle aria-hidden="true" className="w-3.5 h-3.5 shrink-0" />
              {error.message}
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
                disabled={saving}
                className="px-3.5 py-2 text-xs font-semibold text-slate-600 hover:text-slate-900 cursor-pointer"
              >
                Cancelar
              </button>
              <button
                type="submit"
                disabled={saving}
                className="px-5 py-2 text-xs font-bold bg-indigo-600 hover:bg-indigo-700 text-white rounded-lg shadow-md transition active:scale-95 cursor-pointer"
              >
                {saving?'Confirmando no Firestore…':nextHasSla ? 'Confirmar Transição & Iniciar SLA' : 'Confirmar Transição & Registrar Tempo'}
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
};
