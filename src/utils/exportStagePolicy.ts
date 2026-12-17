import type {ProcessTask,Stage} from '../types';
import {normalizeProcessFieldLabel} from './processCustomFieldDeduplication';
import {isStageAfterApproval} from './sla';
const name=(stage:Stage)=>normalizeProcessFieldLabel(stage.name);
function atOrAfter(task:Pick<ProcessTask,'currentStageId'>,stages:readonly Stage[],match:(s:Stage)=>boolean):boolean {
 const current=stages.find(s=>s.id===task.currentStageId)?.order;
 const orders=stages.filter(match).map(s=>s.order).filter(Number.isFinite);
 return typeof current==='number'&&Number.isFinite(current)&&orders.length>0&&current>=Math.min(...orders);
}
export const atFinancialProgramming=(task:Pick<ProcessTask,'currentStageId'>,stages:readonly Stage[])=>atOrAfter(task,stages,s=>name(s)==='PROGRAMACAO FINANCEIRA');
const atReview=(task:ProcessTask,stages:readonly Stage[])=>atOrAfter(task,stages,s=>/\b(CONFERENCIA|REVISAO)\b/.test(name(s)));
const atApproval=(task:ProcessTask,stages:readonly Stage[])=>atOrAfter(task,stages,s=>Boolean(s.isApprovalStage)||/\bAPROVACAO\b/.test(name(s)));
const financial=new Set(['VALOR DO DISTRATO','IPTU EM ABERTO (CLIENTE)','ANO REF. IPTU','INADIMPLÊNCIA DESDE','Nº DE PARCELAS','VALOR NOTIF. CARTÓRIO','PUBLICAÇÃO EDITAL','TAXA DE CARTÓRIO','CARTA COBRANÇA','CUSTAS DE IPTU','DATA DA VISTORIA','STATUS DA VISTORIA','VALOR DA VISTORIA','VISTORIA COM FOTO','VALOR DAS CUSTAS','VALOR A SER PROVISIONADO','DATA E HORA QUE O ACORDO FOI FEITO','DATA E HORA DA LIBERAÇÃO DO DISTRATO (PARA CONFERÊNCIA)']);
export function exportFieldStage(task:ProcessTask,header:string,stages:readonly Stage[]):{required:boolean;reason:string}{
 if(header==='CPF/CNPJ DO CLIENTE')return {required:false,reason:'Não informado'};
 if(header==='DATA E HORA DA APROVAÇÃO')return {required:isStageAfterApproval(task.currentStageId,[...stages]),reason:'Aguardando aprovação'};
 if(header==='DATA E HORA DA LIBERAÇÃO DO DISTRATO (PARA APROVAÇÃO).')return {required:atApproval(task,stages),reason:'Aguardando aprovação'};
 if(header==='PROCESSOS DE PGTO')return {required:atFinancialProgramming(task,stages),reason:'Aguardando programação financeira'};
 if(financial.has(header))return {required:atReview(task,stages)||atApproval(task,stages)||atFinancialProgramming(task,stages),reason:'Aguardando conferência'};
 return {required:true,reason:'Preenchimento pendente'};
}
export function exportMissingReason(task:ProcessTask,header:string,stages:readonly Stage[]):string{
 const rule=exportFieldStage(task,header,stages);
 return rule.required?'Preenchimento pendente':rule.reason;
}
