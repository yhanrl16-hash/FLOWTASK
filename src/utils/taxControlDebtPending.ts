import {atFinancialProgramming} from './exportStagePolicy';
import type {AnnualRevenue,PendingItem,ProcessTask,Stage} from '../types';
import {administrativeChargeSummary,normalizeIptuCalculationDay} from './administrativeCharges';
import {revenueYear} from './revenueResponsibility';
import {allowedCostItems} from '../services/formCatalog';
import {hasActualArchiveRecord} from './myPendingTasks';
import {isTaskCanceled} from './sla';

export const TAX_CONTROL_DEBT_PENDING_ID='tax-control:register-iptu-debts';
export const TAX_CONTROL_DEBT_PENDING_LABEL='Lançar os débitos de IPTU no Controle de Tributos';
const positive=(v:unknown):v is number=>typeof v==='number'&&Number.isFinite(v)&&v>0;
const norm=(v:string|undefined)=>(v||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').trim().toLowerCase();
const isIptu=(item:AnnualRevenue)=>{
 const type=norm(item.costTypeId),label=norm(item.description);
 if(type==='iptu-cost'||/\b(custas?|taxa administrativa|honorarios|notificacao|cartorio)\b/.test(label))return false;
 return ['iptu','iptu-base','itu'].includes(type)||/\b(iptu|itu)\b/.test(label);
};
const isMunicipal=(item:AnnualRevenue)=>isIptu(item)||['lixo','taxa-lixo','waste','waste-fee','cip','iluminacao-publica','contribuicao-iluminacao'].includes(norm(item.costTypeId))||/\b(lixo|cip|iluminacao publica)\b/.test(norm(item.description));
export type TaxDebtDetail={id:string;label:string;period:string;amount:number;client?:number;company?:number;note?:string};

/** Débito informado não é sinônimo de parcela programada ou quitação.
 * Valor original permanece visível mesmo quando a responsabilidade é da empresa. */
export function taxControlDebtDetails(task:ProcessTask):TaxDebtDetail[]{
 if(task.category!=='Distrato Unilateral'&&task.category!=='Distrato Bilateral')return [];
 const admin=task.adminCancellationData;
 if(!admin)return [];
 const source={...admin,iptuRevenueItems:allowedCostItems(admin.iptuRevenueItems||[],task.category)};
 const fiscal=administrativeChargeSummary(source);
 const rows=fiscal.iptu.itemResults;
 const hasIptu=source.iptuRevenueItems.some(item=>isIptu(item)&&positive(item.amount));
 if(rows.some(item=>!item.isCost)){
  if(!hasIptu)return [];
  return rows.filter(item=>!item.isCost&&isMunicipal(item)&&positive(item.amount)).map(item=>{
   const original=source.iptuRevenueItems.find(row=>row.id===item.id);
   const year=original&&revenueYear(original);
   const period=[...new Set([year?String(year):'',original?.period?.trim()||''].filter(Boolean))].join(' · ')||'Exercício não informado';
   return {id:item.id,label:item.description||'Receita municipal',period,amount:item.totalAmount,
    ...(item.responsibilityConfirmed?{client:item.clientAmount,company:item.companyAmount}:{}),
    note:item.outsideClientResponsibility?'Exercício fora da responsabilidade do cliente':item.future?'Exercício futuro não somado ao cálculo':!item.responsibilityConfirmed?'Conferir divisão de responsabilidade na origem':item.isProportional?'Valor proporcional do cliente':'Valor integral'};
  });
 }
 if(positive(admin.iptuBaseValue)){
  const day=normalizeIptuCalculationDay(admin.calculationDate||'');
  return [{id:'annual-base',label:'IPTU — base anual',period:admin.iptuYearsDescription||day.slice(0,4)||'Exercício não informado',amount:admin.iptuBaseValue,...(fiscal.iptu.responsibilityConfirmed?{client:fiscal.iptu.clientAmount,company:fiscal.iptu.companyAmount}:{}),note:'Base anual registrada; não representa quitação.'}];
 }
 if(admin.legacyIptuConfirmed===true&&positive(fiscal.legacyIptuAmount)){
  return [{id:'confirmed-legacy',label:'IPTU — valor agregado confirmado',period:admin.iptuYearsDescription||'Exercício não discriminado',amount:fiscal.legacyIptuAmount,note:'Valor legado confirmado; conferir discriminação por exercício.'}];
 }
 return [];
}
export function taxDebtRegistrationSignature(task:ProcessTask):string{
 const rows=taxControlDebtDetails(task);
 return rows.length?JSON.stringify(rows.map(row=>JSON.stringify(row)).sort()):'';
}
export function taxDebtPendingApplies(task:ProcessTask,stages:Stage[]=[]):boolean{
 return atFinancialProgramming(task,stages)&&!task.isArchived&&!task.completionRegistration?.registeredAt&&!hasActualArchiveRecord(task)&&!isTaskCanceled(task.currentStageId,stages)&&
 !/^(?:processo )?cancelad[oa]s?$/i.test(stages.find(s=>s.id===task.currentStageId)?.name.trim()||'')&&Boolean(taxDebtRegistrationSignature(task));
}
/** Identificador único por processo. Alterações nos débitos exigem nova conferência,
 * mas não reabrem processos arquivados, concluídos ou cancelados. */
export function synchronizeTaxControlDebtPending(task:ProcessTask,at=new Date().toISOString(),stages:Stage[]=[]):ProcessTask{
 const items=task.pendings||[],prior=items.find(p=>p.id===TAX_CONTROL_DEBT_PENDING_ID);
 if(!stages.length)return task;
 if(!taxDebtPendingApplies(task,stages)){
  if(!prior||prior.status==='concluida'||prior.status==='cancelada')return task;
  return {...task,pendings:items.map(p=>p.id===TAX_CONTROL_DEBT_PENDING_ID?{...p,status:'cancelada' as const,completedAt:undefined}:p)};
 }
 const signature=taxDebtRegistrationSignature(task);
 if(prior?.status==='concluida'&&prior.taxDebtRegistrationSignature===signature&&prior.completedAt&&prior.notes?.trim())return task;
 const next:PendingItem={...prior,id:TAX_CONTROL_DEBT_PENDING_ID,description:TAX_CONTROL_DEBT_PENDING_LABEL,
  assignee:prior?.assignee||task.currentAssignee||'A definir',createdAt:prior?.createdAt||at,deadline:prior?.deadline||task.currentStageDeadlineAt||'',
  stageId:task.currentStageId,status:prior?.status==='em_andamento'?'em_andamento':'pendente',completedAt:undefined};
 if(prior?.status==='concluida'){delete next.taxDebtRegistrationSignature;delete next.notes;}
 if(prior&&JSON.stringify(prior)===JSON.stringify(next))return task;
 return {...task,pendings:prior?items.map(p=>p.id===TAX_CONTROL_DEBT_PENDING_ID?next:p):[...items,next]};
}
