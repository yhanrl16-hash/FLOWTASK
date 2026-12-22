import {ensurePostApprovalPendings} from './postApprovalRequirements';
import {approvalTimeComments} from './approvalTimeComment';
import type {ApprovalDecision,CommentItem,ProcessTask,Stage,User} from '../types';
import {savedPaymentContext} from './stageRecordedContext';
import {isPaymentSchedulingStage} from './paymentStageHandoff';
import {appendStageTransitionComment} from './stageTransitionComment';
import {COMMISSION_SALE_CANCELLATION_OBSERVATION,COMMISSION_SALE_CANCELLATION_PREFIX,hasCommissionSaleCancellationObservation,ensureCommissionSaleCancellationPending} from './commissionSaleCancellationObservation';

export function nextApprovalStage(task:ProcessTask,stages:readonly Stage[]):Stage|undefined{
 const current=stages.find(stage=>stage.id===task.currentStageId);
 return stages.find(stage=>stage.order>(current?.order||0))||
  stages.find(stage=>stage.id==='stage-7')||stages.find(stage=>stage.id==='stage-8');
}

export function buildApprovalDecision(task:ProcessTask,stages:readonly Stage[],currentUser:User,approvalDecision:ApprovalDecision,approvalJustification:string,approvedAt?:string):ProcessTask{
    const currentStage=stages.find(stage=>stage.id===task.currentStageId);
    const approvalNextStage=nextApprovalStage(task,stages);
    const paymentNote=approvalDecision==='aprovado'&&isPaymentSchedulingStage(approvalNextStage)?savedPaymentContext(task):'';

    const newApprovalAction = {
      id: `appr-${Date.now()}`,
      deciderName: currentUser.name,
      decision: approvalDecision,
      justification: approvalJustification.trim() || 'Aprovação padrão sem ressalvas.',
      decidedAt: approvedAt??new Date().toISOString(),
      stageName: currentStage?.name || 'Aprovação',
    };

    let targetStageId = task.currentStageId;
    let targetStageName = currentStage?.name || '';

    if (approvalDecision === 'aprovado') {
      const nextStage=approvalNextStage;
      if (nextStage) {
        targetStageId = nextStage.id;
        targetStageName = nextStage.name;
      }
    } else if (approvalDecision === 'correcao_solicitada') {
      const corrStage = stages.find((s) => s.name.toLowerCase().includes('correção')) || stages.find((s) => s.id === 'stage-3');
      if (corrStage) {
        targetStageId = corrStage.id;
        targetStageName = corrStage.name;
      }
    } else if (approvalDecision === 'reprovado') {
      const cancelStage = stages.find((s) => s.isCanceled || s.name.toLowerCase().includes('cancelado')) || stages.find((s) => s.id === 'stage-12');
      if (cancelStage) {
        targetStageId = cancelStage.id;
        targetStageName = cancelStage.name;
      }
    }

    const timerStartedAt = new Date().toISOString();
    const timerDeadlineAt = new Date(Date.now() + 48 * 3600 * 1000).toISOString();

    const prevTimerElapsed = Date.now() - new Date(task.currentStageStartedAt).getTime();
    const prevTimerOverdue = prevTimerElapsed > 48 * 3600 * 1000;

    const updatedTimers = task.timers.map((t) => {
      if (t.status === 'em_andamento') {
        return {
          ...t,
          status: prevTimerOverdue ? ('concluido_com_atraso' as const) : ('concluido_no_prazo' as const),
          endedAt: timerStartedAt,
          endedBy: currentUser.name,
          elapsedMs: prevTimerElapsed,
          reason: `Decisão de Aprovação: ${approvalDecision.toUpperCase()}`,
        };
      }
      return t;
    });

    updatedTimers.push({
      id: `timer-${Date.now()}`,
      stageId: targetStageId,
      stageName: targetStageName,
      startedAt: timerStartedAt,
      deadlineAt: timerDeadlineAt,
      status: 'em_andamento',
      elapsedMs: 0,
      previousStageName: currentStage?.name,
    });

    // A aprovação registra uma observação permanente. Não cancela a venda automaticamente.
    const shouldRegisterCommissionObservation =
      approvalDecision === 'aprovado' && !hasCommissionSaleCancellationObservation(task.comments);
    const commissionObservationComment:CommentItem = {
      id:`comm-commission-cancel-${Date.now()}`,
      authorName:currentUser.name,
      authorRole:currentUser.role,
      content:`${COMMISSION_SALE_CANCELLATION_PREFIX} ${COMMISSION_SALE_CANCELLATION_OBSERVATION}`,
      createdAt:timerStartedAt,
      isResolved:false,
    };

    const approvalHistoryId='hist-'+Date.now();
    const approvalContext={...task,approvals:[newApprovalAction,...(task.approvals||[])]};
    const approvalComments=targetStageId!==task.currentStageId
      ?appendStageTransitionComment(approvalContext,approvalHistoryId,targetStageName,currentUser,timerStartedAt)
      :task.comments;
    const updatedTask: ProcessTask = {
      ...task,
      currentStageId: targetStageId,
      currentStageStartedAt: timerStartedAt,
      currentStageDeadlineAt: timerDeadlineAt,
      approvals: [newApprovalAction, ...(task.approvals||[])],
      comments: shouldRegisterCommissionObservation ? [commissionObservationComment,...(approvalComments||[])] : approvalComments,
      timers: updatedTimers,
      history: [
        {
          id: approvalHistoryId,
          timestamp: timerStartedAt,
          user: currentUser.name,
          previousStageName: currentStage?.name || '',
          newStageName: targetStageName,
          reason: `Decisão de Aprovação: ${approvalDecision.toUpperCase()} - ${approvalJustification}${paymentNote?' | '+paymentNote:''}`, 
          previousTimerDurationMs: prevTimerElapsed,
          completedOnTime: !prevTimerOverdue,
          newDeadline: timerDeadlineAt,
        },
        ...task.history,
      ],
      auditLogs: [
        {
          id:'audit-'+approvalHistoryId,taskId:task.id,processNumber:task.processNumber,
          timestamp:timerStartedAt,user:currentUser.name,action:`Decisão de Aprovação: ${approvalDecision.toUpperCase()}`,
          previousValue:currentStage?.name,newValue:targetStageName,
          details:[approvalJustification.trim(),paymentNote].filter(Boolean).join(' | '),
        },
        ...task.auditLogs,
      ],
    };

    const withPending=approvalDecision==='aprovado'?ensureCommissionSaleCancellationPending(ensurePostApprovalPendings(updatedTask,timerStartedAt),timerStartedAt):updatedTask;
    if(approvalDecision!=='aprovado'||approvedAt)return withPending;
    return {...withPending,comments:approvalTimeComments(withPending,currentUser,'effective',
      undefined,newApprovalAction.decidedAt,timerStartedAt,'comment-approval-decision-'+approvalHistoryId)};
}
