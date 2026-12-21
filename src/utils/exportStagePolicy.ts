import type {ProcessTask,Stage} from '../types';
import type {ADMIN_EXPORT_HEADERS} from './processSpreadsheet';
import {normalizeProcessFieldLabel} from './processCustomFieldDeduplication';
import {isTaskCanceled} from './sla';

type Header=typeof ADMIN_EXPORT_HEADERS[number];
type Milestone='registration'|'review'|'approval'|'afterApproval'|'programming'|'optional'|'derived';
/** Toda coluna tem uma regra explícita. Uma nova coluna exige classificação. */
export const EXPORT_FIELD_MILESTONES={
 'Obra':'registration','CHAVE':'registration','LOTEAMENTO':'registration','VENDA':'registration',
 'IDENTIFICADOR':'registration','CÓD. CLIENTE':'registration','NOME DO CLIENTE':'registration',
 'CPF/CNPJ DO CLIENTE':'optional','CCI':'registration',
 'VALOR DO DISTRATO':'review','IPTU EM ABERTO (CLIENTE)':'review','ANO REF. IPTU':'review',
 'INADIMPLÊNCIA DESDE':'review','Nº DE PARCELAS':'review','VALOR NOTIF. CARTÓRIO':'review',
 'PUBLICAÇÃO EDITAL':'review','TAXA DE CARTÓRIO':'review','CARTA COBRANÇA':'review','CUSTAS DE IPTU':'review',
 'DATA DA VISTORIA':'review','STATUS DA VISTORIA':'review','VALOR DA VISTORIA':'review','VISTORIA COM FOTO':'review',
 'TIPO DO DISTRATO':'registration','VALOR DAS CUSTAS':'review','VALOR A SER PROVISIONADO':'review',
 'USR. CADASTRO':'registration','DATA E HORA QUE O ACORDO FOI FEITO':'review',
 'DATA E HORA DA LIBERAÇÃO DO DISTRATO (PARA CONFERÊNCIA)':'review',
 'STATUS DO PROCESSO DE DISTRATO':'derived','DATA E HORA DA LIBERAÇÃO DO DISTRATO (PARA APOVAÇÃO).':'approval',
 'DATA E HORA DA APROVAÇÃO':'afterApproval','STATUS DO PROCESSO':'derived','Nº DO PROCESSO':'registration',
 'PROCESSOS DE PGTO':'programming',
} satisfies Record<Header,Milestone>;
const name=(stage:Stage)=>normalizeProcessFieldLabel(stage.name);
const canceled=(stage:Stage,stages:readonly Stage[])=>isTaskCanceled(stage.id,[...stages])||/^(?:PROCESSO )?CANCELAD[OA]S?$/.test(name(stage));
const eligible=(stages:readonly Stage[])=>stages.filter(s=>Number.isFinite(s.order)&&!canceled(s,stages));
function current(task:Pick<ProcessTask,'currentStageId'>,stages:readonly Stage[]){
 return eligible(stages).find(s=>s.id===task.currentStageId);
}
function reached(task:Pick<ProcessTask,'currentStageId'>,stages:readonly Stage[],match:(s:Stage)=>boolean,strict=false):boolean{
 const stage=current(task,stages);
 const limits=eligible(stages).filter(match).map(s=>s.order);
 if(!stage||!limits.length)return false;
 return strict?stage.order>Math.max(...limits):stage.order>=Math.min(...limits);
}
const isReview=(stage:Stage)=>/^(?:AGUARDANDO |EM |INICIO DA |ETAPA DE )?(?:CONFERENCIA|REVISAO)(?: DO DISTRATO)?$/.test(name(stage));
const isApproval=(stage:Stage)=>Boolean(stage.isApprovalStage)||/^(?:AGUARDANDO |EM |ETAPA DE )?APROVACAO$/.test(name(stage));
export const isFinancialProgrammingStage=(stage:Stage)=>name(stage)==='PROGRAMACAO FINANCEIRA';
export const atFinancialProgramming=(task:Pick<ProcessTask,'currentStageId'>,stages:readonly Stage[])=>reached(task,stages,isFinancialProgrammingStage);
const reasons:Record<Milestone,string>={registration:'Aguardando cadastro',review:'Aguardando conferência',approval:'Aguardando aprovação',afterApproval:'Aguardando aprovação',programming:'Aguardando programação financeira',optional:'Não informado',derived:'Etapa não identificada'};
export function exportFieldStage(task:ProcessTask,header:string,stages:readonly Stage[]):{required:boolean;reason:string}{
 if(task.category==='Acordo Jurídico'&&header==='INADIMPLÊNCIA DESDE')return {required:false,reason:'Não se aplica'};
 const rule=Object.hasOwn(EXPORT_FIELD_MILESTONES,header)?EXPORT_FIELD_MILESTONES[header as Header]:undefined;
 const stage=stages.find(s=>s.id===task.currentStageId);
 if(stage&&canceled(stage,stages))return {required:false,reason:'Processo cancelado'};
 if(!rule)return {required:false,reason:'Etapa não definida'};
 if(rule==='optional'||rule==='derived')return {required:false,reason:reasons[rule]};
 if(!current(task,stages))return {required:false,reason:'Etapa não identificada'};
 const required=rule==='registration'?reached(task,stages,()=>true):
  rule==='review'?reached(task,stages,isReview):
  rule==='approval'?reached(task,stages,isApproval):
  rule==='afterApproval'?reached(task,stages,isApproval,true):
  atFinancialProgramming(task,stages);
 return {required,reason:reasons[rule]};
}
export function exportMissingReason(task:ProcessTask,header:string,stages:readonly Stage[]):string{
 const rule=exportFieldStage(task,header,stages);
 return rule.required?'Preenchimento pendente':rule.reason;
}
