import type {ProcessTask,PendingItem,Stage,ProcessPaymentEntry,AdministrativeCancellationData,DistratoScreenData} from '../types';
import {getAdministrativeRefund} from './refundDeductions';
import {administrativeChargeSummary,administrativeCostItems} from './administrativeCharges';
import {validPaymentDay} from './paymentEntries';
import {allowedCostItems} from '../services/formCatalog';

export const FINANCIAL_PENDING_PREFIX='post-approval:unilateral-financial:';
type Kind='iptu'|'costs'|'refund'|'review';
export type FinancialRequirement={id:string;label:string;blockingReview?:boolean;required:number;paid:number;remaining:number;review:boolean;fingerprint:string;done:boolean;detail:string};
const cents=(n:unknown)=>typeof n==='number'&&Number.isFinite(n)?Math.max(0,Math.round(n*100)):0;
const norm=(v:string)=>(v||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').trim().toLowerCase();
const paidEntry=(p:ProcessPaymentEntry)=>p.status==='pago'&&Number.isSafeInteger(p.amountCents)&&p.amountCents>0&&validPaymentDay(p.paidDate)&&Boolean(p.proof?.trim()&&p.processNumber?.trim());
function kind(p:ProcessPaymentEntry):Kind|undefined{
 if(p.sourceId){if(p.sourceId==='iptu')return 'iptu';if(p.sourceId==='costs')return 'costs';if(/^refund:\d+$/.test(p.sourceId))return 'refund';return undefined;}
 const s=norm(p.purpose);return s==='iptu'?'iptu':s==='custas'?'costs':/^(provisionado|restituicao do requerente|restituicao do cliente)$/.test(s)?'refund':undefined;
}
export function unilateralFinancialRequirements(task:ProcessTask):FinancialRequirement[]{
 if(task.category!=='Distrato Unilateral')return [];
 const a:Partial<AdministrativeCancellationData>=task.adminCancellationData||{},d:Partial<DistratoScreenData>=task.distratoData||{};
 const admin={...a,iptuRevenueItems:allowedCostItems(a.iptuRevenueItems||[],task.category),costRevenueItems:allowedCostItems(a.costRevenueItems||[],task.category)};
 const fiscal=administrativeChargeSummary(admin);
 let summary:ReturnType<typeof getAdministrativeRefund>|undefined;
 try{summary=getAdministrativeRefund(task);}catch{/* Invalid financial source is a blocking review. */}
 const base=typeof a.refundBaseAmount==='number'&&Number.isFinite(a.refundBaseAmount)?cents(a.refundBaseAmount):typeof d.totalPaidAmount==='number'&&typeof d.calculatedRetentionAmount==='number'?Math.max(0,cents(d.totalPaidAmount)-cents(d.calculatedRetentionAmount)):cents(summary?.allocationBase);
 const iptu=Math.max(cents(summary?.allocationRows[0]?.amount),cents(d.outstandingIptuAmount),cents(fiscal.iptuAmount),cents(a.iptuPaymentAmount));
 const costs=Math.max(cents(summary?.allocationRows[1]?.amount),cents(d.outstandingSaleCostsAmount),cents(summary?.importedFinancials?.costs),administrativeCostItems(admin,task.category).reduce((s,i)=>s+cents(i.amount),0));
 const indicated=Boolean(a.hasIptuPayment||a.iptuYearsDescription?.trim()||a.iptuPaymentAmount||fiscal.unverifiedLegacyIptu||(!fiscal.hasCalculatedSource&&cents(a.iptuPendingAmount)>0)||(!fiscal.hasCalculatedSource&&cents(a.iptuBaseValue)>0)||fiscal.iptu.error||admin.iptuRevenueItems.some(i=>cents(i.amount)>0&&i.useCalculationDate===true&&!admin.calculationDate));
 const refund=Math.max(cents(summary?.finalAmount),cents(a.provisionedRefundAmount));
 const iptuRequired=Math.min(base,iptu);
 const costsRequired=Math.min(Math.max(0,base-iptuRequired),costs);
 const entries=task.paymentEntries||[];
 const counts:Record<Kind,number>={iptu:0,costs:0,refund:0,review:0};
 const seen=new Set<string>();const paymentKeys=new Set<string>();let ambiguous=false;
 for(const p of entries){
  if(p.status==='cancelado')continue;
  const k=kind(p);
  if(!k){if(p.amountCents>0)ambiguous=true;continue;}
  if(paidEntry(p)&&!seen.has(p.id)){const key=JSON.stringify([k,p.sourceId||'',p.parcel,p.processNumber,p.amountCents,p.paidDate,p.proof]);if(paymentKeys.has(key)){ambiguous=true;continue;}paymentKeys.add(key);counts[k]+=p.amountCents;seen.add(p.id);}
 }
 const result:FinancialRequirement[]=[];
 const add=(k:Kind,label:string,required:number,detail:string,review=false,extra:unknown=null)=>{
  const id=FINANCIAL_PENDING_PREFIX+k;
  const fingerprint=JSON.stringify([base,iptu,costs,refund,indicated,extra]);
  const prior=(task.pendings||[]).find(p=>p.id===id);
  const hardBlock=review&&(!summary||refund+iptuRequired+costsRequired>base||ambiguous||entries.some(p=>p.status==='programado'&&p.amountCents>0));
  const manual=review&&!hardBlock&&prior?.status==='concluida'&&!!prior.completedAt&&Boolean(prior.notes?.startsWith('Conferência financeira '+fingerprint+' | ')&&prior.notes.slice(('Conferência financeira '+fingerprint+' | ').length).trim());
  result.push({id,label,required,paid:counts[k],remaining:Math.max(0,required-counts[k]),review:review&&!hardBlock,blockingReview:hardBlock,fingerprint,done:review?manual:counts[k]>=required,detail});
 };
 if(iptuRequired>0)add('iptu','Confirmar pagamento do IPTU',iptuRequired,'Pagamento efetivo com data, valor e referência de comprovante.');
 if(costsRequired>0)add('costs','Confirmar regularização das custas',costsRequired,'Pagamento efetivo com data, valor e referência de comprovante.');
 if(refund>0)add('refund','Confirmar restituição ao titular',refund,'Pagamento efetivo de todas as parcelas de restituição.');
 const reviewReasons=[
  !summary||(!task.adminCancellationData&&!task.distratoData)?'Cálculo financeiro inválido ou indisponível.':'',
  indicated&&iptu===0?'IPTU indicado sem valor apurado.':'',
  fiscal.unverifiedLegacyIptu?'IPTU legado sem conferência.':'',
  iptu>iptuRequired?'IPTU superior ao saldo disponível: conferir destinação e débito remanescente.':'',
  costs>costsRequired?'Custas superiores ao saldo disponível: conferir destinação e débito remanescente.':'',
  ambiguous?'Pagamentos com finalidade/origem não identificada.':'',
  refund+iptuRequired+costsRequired>base?'Distribuição financeira superior à base disponível: conferir os valores de origem.':'',
  entries.some(p=>p.status==='programado'&&p.amountCents>0)?'Existem pagamentos programados sem liquidação confirmada; confira vínculos e cancelamentos.':'',
 ].filter(Boolean);
 if(reviewReasons.length)add('review','Conferir situação financeira e débitos remanescentes',0,reviewReasons.join(' '),true,[reviewReasons,a.iptuYearsDescription,a.iptuPendingAmount,a.iptuRevenueItems,a.costRevenueItems,a.hasIptuPayment,entries.map(p=>[p.id,p.sourceId,p.purpose,p.amountCents,p.status,p.paidDate,p.proof])]);
 return result;
}
export function synchronizeUnilateralFinancialPendings(task:ProcessTask,at:string):ProcessTask{
 if(task.category!=='Distrato Unilateral')return task;
 const requirements=unilateralFinancialRequirements(task);
 const old=task.pendings||[],byId=new Map(old.map(p=>[p.id,p]));
 const active=new Set(requirements.map(r=>r.id));
 const next:PendingItem[]=old.filter(p=>!p.id.startsWith(FINANCIAL_PENDING_PREFIX)||!active.has(p.id)).map(p=>p.id.startsWith(FINANCIAL_PENDING_PREFIX)&&p.status!=='concluida'?{...p,status:'cancelada',completedAt:undefined}:p);
 for(const r of requirements){
  const prior=byId.get(r.id);
  next.push({...prior,id:r.id,description:r.label,assignee:prior?.assignee||task.currentAssignee||'A definir',createdAt:prior?.createdAt||at,deadline:prior?.deadline||'',stageId:prior?.stageId||task.currentStageId,stageName:'Revisão de pagamento',status:r.done?'concluida':'pendente',completedAt:r.done?(prior?.completedAt||at):undefined,notes:r.review?prior?.notes:r.detail});
 }
 return JSON.stringify(old)===JSON.stringify(next)?task:{...task,pendings:next};
}
export function missingUnilateralFinancialRequirements(task:ProcessTask){return unilateralFinancialRequirements(task).filter(r=>!r.done).map(r=>r.label);}
export function assertUnilateralFinancialRequirements(task:ProcessTask){const missing=missingUnilateralFinancialRequirements(task);if(missing.length)throw Error('Finalização bloqueada: '+missing.join('; '));}
export function isFormalFinalStage(stage:Stage|undefined){return Boolean(stage&&!stage.isApprovalStage&&!stage.isPaymentStage&&!stage.isCanceled&&(stage.sidebarGroup==='completed'||stage.sidebarGroups?.includes('completed')||stage.isFinal||/^(finalizado|finalizados|concluido|concluidos|processo finalizado|processo concluido)$/.test(norm(stage.name))));}
