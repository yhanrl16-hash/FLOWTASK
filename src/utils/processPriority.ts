import type {Priority,ProcessTask,Stage} from '../types';
import {inspectionDeadlineApplies} from './processCompletion';
import {isTaskClosed} from './sla';

/**
 * Classificação operacional: prioridade é recalculada a partir dos dados,
 * sem reescrever processos no Firestore por causa da passagem do tempo.
 */
type PriorityProcess = Pick<ProcessTask,'category'|'currentStageId'> & Partial<Pick<
  ProcessTask,
  'expectedEndAt'|'paymentDate'|'paymentAllocations'|'payment'|'approvals'|'completionRegistration'|'isArchived'
>> & {adminCancellationData?: {inspectionPhotoDate?:string} | null};

export type ProcessPriorityResult = {
  level:Priority;
  reason:string;
  deadline:string|null;
  daysRemaining:number|null;
  source:'vistoria'|'pagamento'|'conclusao'|null;
};

const DAY_MS=24*60*60*1000;
const ymd=/^(\d{4})-(\d{2})-(\d{2})$/;

/** Aceita YYYY-MM-DD ou datetime ISO. Rejeita datas impossíveis. */
function calendarDay(value:string|undefined):number|null {
  if(!value?.trim())return null;
  const input=value.trim();
  const match=ymd.exec(input);
  if(match){
    const year=Number(match[1]),month=Number(match[2]),day=Number(match[3]);
    const date=new Date(Date.UTC(year,month-1,day));
    if(date.getUTCFullYear()!==year||date.getUTCMonth()!==month-1||date.getUTCDate()!==day)return null;
    return date.getTime();
  }
  if(!/^\d{4}-\d{2}-\d{2}T/.test(input))return null;
  const date=new Date(input);
  if(!Number.isFinite(date.getTime()))return null;
  return Date.UTC(date.getFullYear(),date.getMonth(),date.getDate());
}

function todayDay(now:Date):number {
  return Date.UTC(now.getFullYear(),now.getMonth(),now.getDate());
}

const levelForDays=(days:number):Priority=>days<=2?'urgente':days<=7?'alta':days<=15?'normal':'baixa';

export function resolveProcessPriority(
  task:PriorityProcess,
  stages:Stage[]=[],
  now:Date=new Date(),
):ProcessPriorityResult {
  if(isTaskClosed(task.currentStageId,stages)||task.isArchived){
    return {level:'baixa',reason:'Processo encerrado ou arquivado',deadline:null,daysRemaining:null,source:null};
  }
  const reference=Number.isFinite(now.getTime())?now:new Date();
  const today=todayDay(reference);
  const deadlines:{source:NonNullable<ProcessPriorityResult['source']>;name:string;at:number}[]=[];
  const add=(source:NonNullable<ProcessPriorityResult['source']>,name:string,value:string|undefined)=>{
    const at=calendarDay(value);
    if(at!==null)deadlines.push({source,name,at});
  };

  // A foto tem validade de 30 dias. Sem data válida não se inventa vencimento.
  const photoDay=calendarDay(task.adminCancellationData?.inspectionPhotoDate);
  if(photoDay!==null&&photoDay<=today&&inspectionDeadlineApplies(task as ProcessTask,stages)){
    deadlines.push({source:'vistoria',name:'Vistoria',at:photoDay+30*DAY_MS});
  }

  // Uma quitação comprovada elimina SOMENTE o pagamento correspondente.
  // IPTU e custas ainda pendentes permanecem no cálculo, mesmo se o pagamento
  // principal tiver sido realizado.
  const mainPaymentPaid=task.payment?.status==='pago'||Boolean(task.payment?.paidAt);
  if(!mainPaymentPaid){
    add('pagamento','Pagamento previsto',task.paymentDate);
    add('pagamento','Pagamento com vencimento',task.payment?.dueDate);
  }
  const allocations=task.paymentAllocations;
  const labels={iptu:'Pagamento IPTU',costs:'Pagamento de custas',provisioned:'Pagamento provisionado'} as const;
  for(const key of ['iptu','costs','provisioned'] as const){
    const item=allocations?.[key];
    // Data de pagamento informada é relevante mesmo antes da confirmação
    // de agendamento (scheduleConfirmed controla apenas o calendário).
    if(item?.paymentDate && !(key==='provisioned'&&mainPaymentPaid))
      add('pagamento',labels[key],item.paymentDate);
  }
  add('conclusao','Conclusão prevista',task.expectedEndAt);
  if(!deadlines.length){
    return {level:'normal',reason:'Nenhum prazo válido informado para classificação automática',deadline:null,daysRemaining:null,source:null};
  }

  deadlines.sort((a,b)=>a.at-b.at);
  const nearest=deadlines[0];
  const days=Math.round((nearest.at-today)/DAY_MS);
  const when=days<0?`vencido há ${-days} dia(s)`:days===0?'vence hoje':`vence em ${days} dia(s)`;
  return {
    level:levelForDays(days),
    reason:`${nearest.name}: ${when}`,
    deadline:new Date(nearest.at).toISOString().slice(0,10),
    daysRemaining:days,
    source:nearest.source,
  };
}
