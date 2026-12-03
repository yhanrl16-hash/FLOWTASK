import type {ProcessCategory,Stage} from '../types';
import {isApprovalDestination,isArchiveDestination} from './stageTransitionComment';
import {isFinalCommentStage} from './finalHandoffComment';
import {isPaymentSchedulingStage} from './paymentStageHandoff';

export const RECOMMENDATION_CONTEXT:Record<ProcessCategory,string>={
 'Distrato Unilateral':'Conferência do cancelamento por inadimplência; IPTU, custas e restituição somente conforme os dados do processo.',
 'Distrato Bilateral':'Conferência do requerimento, documentação e termo bilateral; programação financeira quando aplicável.',
 'Acordo Jurídico':'Conferência do acordo e de suas condições; pagamentos e parcelas conforme os registros, inclusive honorários quando aplicáveis.'
};
export function recommendedStageComponents(category:ProcessCategory,stage:Stage):string[]{
 const name=stage.name.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();
 const result=['builtin-comment','builtin-history'];
 const archive=isArchiveDestination(stage.name)||stage.sidebarGroup==='archive'||stage.sidebarGroups?.includes('archive')||isFinalCommentStage(stage);
 const approval=isApprovalDestination(stage)&&!stage.isCanceled;
 const payment=isPaymentSchedulingStage(stage)||/pagamento|liquidac|tesouraria|financeiro/.test(name);
 const review=Boolean(stage.isInitial||/confer|revis|correc|reprov|document/.test(name));
 const signature=/assinatur/.test(name);
 if(stage.isCanceled)return result;
 if(review||approval||(signature&&category!=='Distrato Unilateral'))result.push('builtin-review');
 if(approval)result.push('builtin-approval');
 if(review||approval||payment||archive)result.push('builtin-financial');
 if(payment||archive)result.push('builtin-payment');
 if(archive)result.push('builtin-archive');
 if(!archive&&stage.countsSla!==false)result.push('builtin-sla');
 return [...new Set(result)];
}
