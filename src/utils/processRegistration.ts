import type {Stage} from '../types';
import {isFormalFinalStage} from './unilateralFinancialFinalization';
import {isArchiveStage} from './postApprovalRequirements';
import {classifyTechnicalFailure} from './technicalLogs';

export function initialRegistrationStage(stages:readonly Stage[]):Stage|undefined{
 const eligible=stages.filter(s=>!s.isCanceled&&!isFormalFinalStage(s)&&!isArchiveStage(s)&&!s.isApprovalStage&&!s.isPaymentStage);
 return [...eligible].sort((a,b)=>Number(Boolean(b.isInitial))-Number(Boolean(a.isInitial))||a.order-b.order)[0];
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
