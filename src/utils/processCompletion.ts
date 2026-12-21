import {appendStageTransitionComment} from './stageTransitionComment';
import {buildFinalHandoffComment} from './finalHandoffComment';
import type {ProcessTask,Stage} from '../types';
import {isTaskClosed,isTaskCompletedOrFinal,isTaskApproved,isStageAfterApproval} from './sla';
/** Recognize legacy post-approval stage labels even when approval metadata is incomplete. */
function inspectionPostApprovalStage(stageId:string,stages:Stage[]):boolean{
 const stage=stages.find(s=>s.id===stageId);
 if(!stage)return false;
 const name=stage.name.normalize('NFD').replace(/[\u0300-\u036f]/g,'').trim().toLowerCase();
 return /^(?:processo aprovado|aprovad[oa]s?|aguardando assinatura|programacao financeira|encaminhado (?:p\/|para) pagamento|aguardando pagamento|em pagamento|pagamento realizado|pagamento em andamento|remessa bancaria|aguardando arquivo|encaminhado (?:p\/|para) arquivo)(?:$|\s)/.test(name);
}
export function inspectionDeadlineApplies(task:Pick<ProcessTask,'category'|'currentStageId'|'completionRegistration'> & Partial<Pick<ProcessTask,'approvals'|'approvalEffectiveRegistration'|'isArchived'>>,stages:Stage[]=[]):boolean{
 return !task.isArchived&&!task.approvalEffectiveRegistration?.approvedAt&&!isStageAfterApproval(task.currentStageId,stages)&&!inspectionPostApprovalStage(task.currentStageId,stages)&&task.category==='Distrato Unilateral'&&!isTaskClosed(task.currentStageId,stages)&&!isTaskApproved(task as ProcessTask,stages)&&(!task.completionRegistration||task.completionRegistration.stageId!==task.currentStageId);
}
export function completeProcessRecord(task:ProcessTask,stages:Stage[],actor:{id:string;name:string;role?:string},now=new Date().toISOString()):ProcessTask{
 if(isTaskCompletedOrFinal(task.currentStageId,stages)&&!task.timers.some(timer=>timer.status==='em_andamento'))return task;
 const finalStage=stages.find(stage=>stage.isFinal&&!stage.isCanceled&&!stage.isPaymentStage)||stages.find(stage=>stage.id==='stage-11');
 if(!finalStage)throw Error('Configure uma etapa final antes de marcar o processo como concluído.');
 const historyId='completion-'+crypto.randomUUID();
 const comment=buildFinalHandoffComment(task);
 return {...task,comments:appendStageTransitionComment(task,historyId,finalStage.name,{...actor,role:actor.role||'Operador'},now,comment),currentStageId:finalStage.id,currentStageStartedAt:now,currentStageDeadlineAt:now,
  completionRegistration:{registeredAt:now,registeredBy:actor.name,registeredById:actor.id,stageId:finalStage.id},
  timers:task.timers.map(timer=>timer.status==='em_andamento'?{...timer,status:'concluido_sem_afericao' as const,endedAt:now,endedBy:actor.name,reason:'Conclusão registrada manualmente; prazo anterior não aferido.'}:timer),
  history:[...task.history,{id:historyId,comment,timestamp:now,user:actor.name,previousStageName:stages.find(s=>s.id===task.currentStageId)?.name||task.currentStageId,newStageName:finalStage.name,reason:'Registro manual de conclusão; sem criação de aprovação ou quitação.'}],
  auditLogs:[...task.auditLogs,{id:'completion-'+crypto.randomUUID(),taskId:task.id,processNumber:task.processNumber,timestamp:now,user:actor.name,action:'Conclusão registrada',previousValue:task.currentStageId,newValue:finalStage.id,details:'Contagem operacional e de vistoria encerrada. Aprovações, valores e pagamentos preservados.'}],
 };
}
