import type {Stage,ProcessCategory} from '../types';
import {isTaskClosed} from './sla';
import {isFormalFinalStage} from './unilateralFinancialFinalization';
import {isArchiveStage} from './postApprovalRequirements';
import {classifyTechnicalFailure} from './technicalLogs';

/** Cadastro em aberto nunca equivale a conclusão, arquivamento ou pagamento. */
export function registrationStages(stages:readonly Stage[]):Stage[]{
 return stages.filter(s=>!isTaskClosed(s.id,[...stages])&&!isFormalFinalStage(s)&&!isArchiveStage(s)&&!s.isApprovalStage&&!s.isPaymentStage&&!/^(?:processo )?(?:aprovad[oa]s?|cancelad[oa]s?|pagamento realizado|pagamento conclu[ií]do)$/i.test(s.name.trim())).sort((a,b)=>a.order-b.order);
}
export function initialRegistrationStage(stages:readonly Stage[]):Stage|undefined{
 const eligible=registrationStages(stages);
 return eligible.find(s=>s.isInitial)||eligible[0];
}
export function resolveRegistrationStage(stages:readonly Stage[],selectedId:string):Stage|undefined{
 return registrationStages(stages).find(s=>s.id===selectedId)||initialRegistrationStage(stages);
}
/** A ficha financeira do unilateral só é preenchida após o cadastro manual.
 * A conclusão permanece disponível na tela do processo, com todas as validações.
 * Importações com dados financeiros seguem as regras de persistência existentes. */
export function canRegisterCompletedManually(category:ProcessCategory):boolean{
 return category!=='Distrato Unilateral';
}
export class ProcessCreationError extends Error{
 readonly code?:string;
 constructor(public readonly phase:string,cause:unknown){
  super(cause instanceof Error?cause.message:String(cause));
  this.name='ProcessCreationError';
  const code=(cause as {code?:unknown}|null)?.code;
  if(typeof code==='string')this.code=code;
 }
}
export function describeProcessCreationFailure(error:unknown):string{
 const phase=error instanceof ProcessCreationError?' Etapa: '+error.phase+'.':'';
 const code=classifyTechnicalFailure(error);
 const raw=error instanceof Error?error.message:String(error);
 const cause:Record<string,string>={
  PERMISSION_DENIED:'O Firestore recusou a operação. Confira a permissão de criar processos, o acesso ativo e as regras publicadas.',
  QUOTA_EXCEEDED:'O limite de operações do Firestore foi atingido. Confira a quota do projeto.',
  NETWORK_OR_UNAVAILABLE:'Não foi possível confirmar a conexão com o Firestore.',
  AUTHENTICATION:'A sessão não foi confirmada pelo banco.',
  TIMEOUT:'O banco não confirmou a operação dentro do prazo.',
  CONFLICT:'Houve conflito de gravação. Confira se o processo já existe antes de repetir.',
 };
 return (cause[code]||'Falha ao cadastrar: '+raw)+phase+(cause[code]?' Código: '+code+'.':'');
}
