import type {ProcessTask,Stage} from '../types';
import type {AccountProfile} from '../services/accessPolicy';
import {authorizeProcessAction} from '../services/accessPolicy';
import {missingUnilateralFinancialRequirements,isFormalFinalStage} from './unilateralFinancialFinalization';
import {assertArchiveRequirements,isArchiveStage,isPaymentCompletionStage,paymentSchedulingRequirements} from './postApprovalRequirements';

export function validateStageWithAdministrativeException(task:ProcessTask,destination:Stage,actor:AccountProfile|null|undefined,reason:string):string[]{
 if(isArchiveStage(destination)){assertArchiveRequirements(task);return [];}
 if(!isFormalFinalStage(destination)&&!isPaymentCompletionStage(destination))return [];
 const missing=[...missingUnilateralFinancialRequirements(task),...paymentSchedulingRequirements(task).filter(r=>!r.done).map(r=>r.label)];
 if(!missing.length)return [];
 if(actor?.role!=='Administrador'||!authorizeProcessAction(actor,'approve'))throw Error('Finalização bloqueada: '+missing.join('; '));
 if(!reason.trim())throw Error('Informe uma justificativa administrativa para avançar com pendências.');
 return missing;
}
export function recordAdministrativeException(task:ProcessTask,actor:AccountProfile,reason:string,missing:string[],at:string):ProcessTask{
 if(!missing.length)return task;
 const details='Justificativa: '+reason.trim()+' | Pendências mantidas: '+missing.join('; ');
 return {...task,auditLogs:[{id:crypto.randomUUID(),taskId:task.id,processNumber:task.processNumber,timestamp:at,user:actor.name,action:'Avanço administrativo com pendências',details},...(task.auditLogs||[])]};
}
