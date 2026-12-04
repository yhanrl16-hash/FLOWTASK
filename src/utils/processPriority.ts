import type {Priority,ProcessTask,Stage} from '../types';
import {inspectionDeadlineApplies} from './processCompletion';
import {isTaskClosed} from './sla';
import {paymentDateReached,paymentCalendarDay} from './paymentDataValidation';
import {validRecordedDelivery} from './processRemittance';

/**
 * A prioridade operacional considera somente dois prazos:
 * 1) vistoria: data da fotografia + 30 dias, quando exigível;
 * 2) entrega ao Financeiro antes da primeira parcela, com prioridade proporcional
 *    ao intervalo entre a geração e a data-limite de entrega. Sem parcelamento,
 *    o pagamento único previsto mantém a regra anterior.
 *
 * Datas de outras parcelas, IPTU, custas, conclusão geral e SLA da etapa
 * não podem antecipar indevidamente a prioridade do processo.
 */
type PriorityProcess=Pick<ProcessTask,'category'|'currentStageId'> & Partial<Pick<
 ProcessTask,
 'adminCancellationData'|'agreementData'|'paymentDate'|'payment'|
 'priorityOverride'|'isArchived'|'completionRegistration'|'approvals'|'approvalEffectiveRegistration'|
 'openedAt'|'processCalculationDate'|'remittances'|'currentStageStartedAt'
>>;

export type ProcessPriorityResult={
 level:Priority;
 automaticLevel:Priority;
 overridden:boolean;
 reason:string;
 deadline:string|null;
 daysRemaining:number|null;
 source:'vistoria'|'pagamento'|null;
 /** Datas civis calculadas, não comprovantes de entrega. */
 paymentDeadline?:string;
 idealFinanceDelivery?:string;
 financialWindowDays?:number;
 financialElapsedPercent?:number;
 priorityThresholds?:{normal:number;alta:number;urgente:number;lowStart:number};
};

/**
 * A prioridade operacional só tem significado para processos em andamento.
 * Etapas realmente finais, canceladas e arquivadas não integram a
 * categorização automática nem os gráficos, mesmo com prazo vencido ou
 * override manual. Remessa pendente para Arquivo NÃO é arquivamento.
 * Não depende da aba de navegação, pois "Finalizados" pode agrupá-los
 * sem que tenham sido efetivamente concluídos.
 */
export function isOpenPriorityProcess(task:PriorityProcess,stages:readonly Stage[]=[]):boolean{
 if(task.isArchived||isTaskClosed(task.currentStageId,[...stages]))return false;
 if(task.completionRegistration?.stageId===task.currentStageId)return false;
 const stage=stages.find(item=>item.id===task.currentStageId);
 if(!stage)return true;
 const name=stage.name.normalize('NFD').replace(/[\u0300-\u036f]/g,'').trim().toLowerCase();
 return !/^(?:processo\s+)?(?:concluido|concluida|concluidos|concluidas|finalizado|finalizada|finalizados|finalizadas|arquivado|arquivada|arquivados|arquivadas|arquivo|encerrado|encerrada|cancelado|cancelada)(?:\s|$)/.test(name);
}

const DAY_MS=24*60*60*1000;
const ymd=/^(\d{4})-(\d{2})-(\d{2})$/;
const priorities:Priority[]=['baixa','normal','alta','urgente'];

function calendarDay(value:string|undefined):number|null{
 if(!value?.trim())return null;
 const candidate=value.trim();
 if(!/^[0-9]{4}-[0-9]{2}-[0-9]{2}(?:T|$)/.test(candidate))return null;
 const date=ymd.exec(candidate.slice(0,10));
 if(!date)return null;
 const year=Number(date[1]),month=Number(date[2]),day=Number(date[3]);
 const instant=new Date(Date.UTC(year,month-1,day));
 if(instant.getUTCFullYear()!==year||instant.getUTCMonth()!==month-1||instant.getUTCDate()!==day)
  return null;
 // Caso seja datetime, rejeitar entradas impossíveis em vez de gerar vencimento fictício.
 if(candidate.length>10&&(!/^\d{4}-\d{2}-\d{2}T/.test(candidate)||Number.isNaN(Date.parse(candidate))))
  return null;
 return instant.getTime();
}
const priorityLimits={normal:15,alta:7,urgente:2} as const;
const levelForDays=(days:number):Priority=>days<=priorityLimits.urgente?'urgente':days<=priorityLimits.alta?'alta':days<=priorityLimits.normal?'normal':'baixa';
export const FINANCE_DELIVERY_IDEAL_DAYS=10;
export const FINANCE_DELIVERY_LIMIT_DAYS=5;
const isoDay=(day:number)=>new Date(day).toISOString().slice(0,10);
const brDay=(day:number)=>isoDay(day).split('-').reverse().join('/');
const financialThresholds=(windowDays:number)=>({normal:Math.max(10,Math.floor(windowDays*.7)),alta:Math.max(5,Math.floor(windowDays*.4)),urgente:Math.max(2,Math.floor(windowDays*.15)),lowStart:Math.max(30,windowDays)});
const priorityLabel:Record<Priority,string>={baixa:'Baixa',normal:'Normal',alta:'Alta',urgente:'Urgente'};

export function resolveAutomaticProcessPriority(
 task:PriorityProcess,stages:Stage[]=[],now:Date=new Date(),
):ProcessPriorityResult{
 if(!isOpenPriorityProcess(task,stages)){
  return {level:'baixa',automaticLevel:'baixa',overridden:false,
   reason:'Processo encerrado ou arquivado',deadline:null,daysRemaining:null,source:null};
 }
 const current=Number.isFinite(now.getTime())?now:new Date();
 const today=calendarDay(paymentCalendarDay(current))!;
 type Choice={source:'vistoria'|'pagamento';name:string;day:number;level?:Priority;detail?:string;financial?:Pick<ProcessPriorityResult,'paymentDeadline'|'idealFinanceDelivery'|'financialWindowDays'|'financialElapsedPercent'|'priorityThresholds'>};
 const choices:Choice[]=[];
 const add=(source:'vistoria'|'pagamento',name:string,value:string|undefined)=>{
  const day=calendarDay(value);
  if(day===null)return;
  // A data atingida confirma o marco operacional do pagamento, sem registrar quitação.
  // Pendências de dados, documentos e divergências continuam sendo avaliadas separadamente.
  if(source==='pagamento'&&paymentDateReached(new Date(day).toISOString().slice(0,10),current))return;
  choices.push({source,name,day});
 };

 // Uma remessa comprovada para Financeiro nesta etapa retira a urgência de entrega.
 const stageStarted=Date.parse(task.currentStageStartedAt||'');
 const generation=calendarDay(task.processCalculationDate)??calendarDay(task.openedAt);
 const confirmedFinance=(task.remittances||[]).some(row=>{
  if(row.destination!=='Depto Financeiro'&&row.destination!=='Arquivo & Financeiro')return false;
  if(!validRecordedDelivery(row)||Date.parse(row.effectiveSentAt!)>current.getTime()||Date.parse(row.sentAt)>current.getTime())return false;
  if(generation!==null&&calendarDay(row.effectiveSentAt)!<generation)return false;
  return !Number.isFinite(stageStarted)||Date.parse(row.sentAt)>=stageStarted;
 });
 const addFirstPayment=(name:string,value:string|undefined)=>{
  const paymentDay=calendarDay(value);
  if(paymentDay===null||confirmedFinance)return;
  const ideal=paymentDay-FINANCE_DELIVERY_IDEAL_DAYS*DAY_MS;
  const deadline=paymentDay-FINANCE_DELIVERY_LIMIT_DAYS*DAY_MS;
  const days=Math.round((deadline-today)/DAY_MS);
  const validGeneration=generation!==null&&generation<=today;
  const windowDays=validGeneration?Math.max(0,Math.round((deadline-generation!)/DAY_MS)):0;
  const thresholds=financialThresholds(windowDays);
  const level:Priority=days<=thresholds.urgente?'urgente':days<=thresholds.alta?'alta':days<=thresholds.normal?'normal':'baixa';
  const consumed=validGeneration?(windowDays>0?Math.max(0,Math.min(100,(windowDays-days)/windowDays*100)):100):undefined;
  choices.push({source:'pagamento',name,day:deadline,level,
   detail:'1ª parcela: '+brDay(paymentDay)+' · Entrega ideal ao Financeiro: '+brDay(ideal)+' · Limite: '+brDay(deadline)+(consumed===undefined?'':' · Prazo consumido: '+Math.round(consumed)+'%'),
   financial:{paymentDeadline:isoDay(paymentDay),idealFinanceDelivery:isoDay(ideal),...(validGeneration?{financialWindowDays:windowDays,financialElapsedPercent:consumed}:{}),priorityThresholds:thresholds}});
 };

 // A vistoria é controlada pela validade de 30 dias da fotografia.
 const photo=calendarDay(task.adminCancellationData?.inspectionPhotoDate);
 if(photo!==null&&photo<=today&&inspectionDeadlineApplies(task as ProcessTask,stages))
  choices.push({source:'vistoria',name:'Prazo da vistoria (foto + 30 dias)',day:photo+30*DAY_MS});

 const adminFirst=task.adminCancellationData?.refundFirstDueDate;
 const agreement=task.agreementData;
 const applicantFirst=agreement?.applicantInstallments?.find(row=>row.number===1)
  ||agreement?.applicantInstallments?.[0];
 const agreementFirst=agreement?.firstDueDate||applicantFirst?.dueDate;
 // A primeira parcela já paga não deve permanecer vencida indefinidamente.
 const paidFirst=applicantFirst?.status==='Pago';
 const configuredFirst=task.category==='Acordo Jurídico'
  ?Boolean(agreementFirst):Boolean(adminFirst);
 if(task.category==='Acordo Jurídico'){
  if(!paidFirst)addFirstPayment('Entrega ao Financeiro — 1ª parcela do acordo',agreementFirst);
 }else{
  addFirstPayment('Entrega ao Financeiro — 1ª parcela de restituição',adminFirst);
 }
 // Sem primeira parcela cadastrada, aceitar o pagamento único da obrigação.
 // Não usar datas de IPTU, custas ou parcelas posteriores no cálculo.
 if(!configuredFirst&&task.payment?.status!=='pago'&&!task.payment?.paidAt)
  add('pagamento','Pagamento único previsto',task.paymentDate);
 if(!choices.length)
  return {level:'normal',automaticLevel:'normal',overridden:false,
   reason:'Sem prazo ativo de vistoria ou pagamento futuro',deadline:null,
   daysRemaining:null,source:null};
 choices.sort((a,b)=>priorities.indexOf(b.level??levelForDays(Math.round((b.day-today)/DAY_MS)))-priorities.indexOf(a.level??levelForDays(Math.round((a.day-today)/DAY_MS)))||a.day-b.day);
 const closest=choices[0],days=Math.round((closest.day-today)/DAY_MS);
 const when=days<0?`vencido há ${-days} dia(s)`:days===0?'vence hoje':`vence em ${days} dia(s)`;
 const level=closest.level??levelForDays(days);
 return {level,automaticLevel:level,overridden:false,reason:`${closest.name}: ${when}${closest.detail?' · '+closest.detail:''}`,
  deadline:isoDay(closest.day),
  daysRemaining:days,source:closest.source,...closest.financial};
}

/** A edição manual prevalece até o operador selecionar "Automática" no SLA. */
export function resolveProcessPriority(
 task:PriorityProcess,stages:Stage[]=[],now:Date=new Date(),
):ProcessPriorityResult{
 const automatic=resolveAutomaticProcessPriority(task,stages,now);
 const override=task.priorityOverride;
 if(!override||!priorities.includes(override)||
    !isOpenPriorityProcess(task,stages))return automatic;
 return {...automatic,level:override,overridden:true,
  reason:`Ajustada manualmente para ${priorityLabel[override]}. Referência automática: ${automatic.reason}`};
}

/** Presentation only: use the same thresholds as the operational resolver.
 * Low priority is unbounded, so its visual approach window is 30 to 15 days.
 * Manual overrides and missing dates never imply a calculated transition. */
export function priorityProgress(result:ProcessPriorityResult,now?:Date):{position:number|null;next:Priority|null;daysToNext:number|null}{
 const index=priorities.indexOf(result.level);
 const days=result.daysRemaining;
 if(result.overridden)return {position:(index+.5)*25,next:null,daysToNext:null};
 if(days===null||!Number.isFinite(days))return {position:null,next:null,daysToNext:null};
 const t=result.priorityThresholds;
 const limits=t?[t.lowStart,t.normal,t.alta,t.urgente,0]:[30,priorityLimits.normal,priorityLimits.alta,priorityLimits.urgente,0];
 const start=now&&Number.isFinite(now.getTime())?new Date(now.getFullYear(),now.getMonth(),now.getDate()):null;
 const end=start?new Date(start.getFullYear(),start.getMonth(),start.getDate()+1):null;
 const elapsed=start&&end&&now?Math.max(0,Math.min(1,(now.getTime()-start.getTime())/(end.getTime()-start.getTime()))):0;
 const remaining=days-elapsed;
 const fraction=Math.max(0,Math.min(1,(limits[index]-remaining)/Math.max(1,limits[index]-limits[index+1])));
 return {position:index*25+fraction*25,next:priorities[index+1]??null,daysToNext:index<3?Math.max(0,remaining-limits[index+1]):null};
}
