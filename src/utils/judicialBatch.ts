import {propertyLabel} from '../../functions/judicialMail.cjs';
import {validPaymentReference} from './paymentDataValidation';
import {resolvePaymentAllocations} from './paymentAllocations';
import {hasActualArchiveRecord} from './myPendingTasks';
import {isTaskClosed} from './sla';
import {effectiveApprovalTime} from './approvalEffectiveTime';
import {INITIAL_STAGES} from '../data/mockData';
import {paymentCalendarDay} from './judicialAlerts';
import {pendingJudicial} from './judicialAlerts';
import type {ProcessTask,Stage} from '../types';

export function propertySummary(task:ProcessTask){
  return [task.enterprise,propertyLabel(task)].filter(Boolean).join(' • ');
}

// A programação também mostra cadastros sem parcela apta, sem autorizar disparos.
export function reviewReason(task:ProcessTask,stages:Stage[]=INITIAL_STAGES){
  if(task.category!=='Acordo Jurídico')return '';
  const allocation=resolvePaymentAllocations(task).provisioned;
  if(validPaymentReference(allocation?.paymentProcessNumber)||
     task.paymentEntries?.some(e=>e.status!=='cancelado'&&validPaymentReference(e.processNumber)&&
       (e.sourceId==='applicant:1'||e.sourceId==='lawyer:1'||(!e.sourceId&&(!e.parcel||e.parcel.startsWith('1/'))))))return '';
  if(hasActualArchiveRecord(task))return 'Arquivado';
  const stage=stages.find(s=>s.id===task.currentStageId);
  if(!stage)return 'Etapa não identificada';
  if(isTaskClosed(stage.id,stages)||task.completionRegistration?.stageId===stage.id||/^cancelad[oa]s?$/i.test(stage.name.trim()))return 'Encerrado ou cancelado';
  if(task.payment?.status==='pago'||task.paymentEntries?.some(e=>e.status==='pago'))return 'Pagamento com baixa';
  if(!task.agreementData)return 'Dados do acordo pendentes';
  return 'Conferir a primeira parcela, o vencimento e a situação do acordo';
}

type Route={to:string[];cc:string[];bcc:string[]};
type Routes=Record<number,Route>;
export function candidates(name:string,task:ProcessTask,stages:Stage[]|undefined,now:Date,routes:Routes,manual=false){
  return pendingJudicial(task,stages,now).filter(r=>manual||(r.days>=0&&r.days<=10)).map(row=>{
    const day=routes[row.days]?row.days:10;
    const route=routes[day];
    const group=JSON.stringify([route.to,route.cc,route.bcc].map(list=>[...list].sort()));
    const key=[name,row.id,row.date];
    // A primeira oportunidade usa a reserva de 10 dias mesmo se o cadastro for tardio.
    const selection=[...key,row.amountCents,row.parcel,row.purpose,row.approved,task.processNumber,task.enterprise,task.clientName,propertyLabel(task)];
    return {name,task,row,day,route,group,selection,key:[...key,day],initial:[...key,10]};
  });
}
export function groupCandidates<T extends {group:string;row:{date:string};name:string}>(items:T[]){
  const groups=new Map<string,T[]>();
  for(const item of [...items].sort((a,b)=>a.row.date.localeCompare(b.row.date)||a.name.localeCompare(b.name))){
    if(!groups.has(item.group)) groups.set(item.group,[]);
    groups.get(item.group)!.push(item);
  }
  return Array.from(groups.values());
}

export type TestRange={min:number|null;max:number|null;approval:'all'|'approved'|'pending'|'today'};
export function validateTestRange(filter:TestRange){
  if(!filter||!['all','approved','pending','today'].includes(filter.approval)||
      [filter.min,filter.max].some(n=>n!==null&&!Number.isSafeInteger(n))||
      (filter.min!==null&&filter.max!==null&&filter.min>filter.max))
    throw Error('Informe dias inteiros e um prazo final igual ou maior que o inicial.');
}
export function testCandidates(id:string,task:ProcessTask,stages:Stage[]|undefined,now:Date,filter:TestRange){
  validateTestRange(filter);
  return pendingJudicial(task,stages,now).flatMap(row=>{
    const approvedAt=effectiveApprovalTime(task,stages||INITIAL_STAGES,now)?.at;
    const approvalDate=approvedAt?paymentCalendarDay(new Date(approvedAt)):'';
    if((filter.min!==null&&row.days<filter.min)||(filter.max!==null&&row.days>filter.max)||
       (filter.approval==='approved'&&!row.approved)||(filter.approval==='pending'&&row.approved)||
       (filter.approval==='today'&&approvalDate!==paymentCalendarDay(now)))return [];
    // A confirmação vale somente para os dados apresentados na consulta.
    const key=[id,row.id,row.date,row.amountCents,row.parcel,row.purpose,approvalDate,
      task.processNumber,task.enterprise,task.clientName,propertyLabel(task)].map(v=>v??'');
    return [{id,task,row,key,approvalDate}];
  });
}
