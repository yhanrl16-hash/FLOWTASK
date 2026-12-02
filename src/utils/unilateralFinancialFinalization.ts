import type {ProcessTask,PendingItem,Stage,ProcessPaymentEntry,AdministrativeCancellationData,DistratoScreenData} from '../types';
import {getAdministrativeRefund} from './refundDeductions';
import {canonicalDistratoAllocation} from './canonicalDistratoAllocation';
import {administrativeChargeSummary,administrativeCostItems} from './administrativeCharges';
import {validPaymentDay,validPaymentReference,hasRegisteredPaymentData} from './paymentEntries';
import {processPaymentSources,paymentSourceRegistration} from './processPaymentSources';
import {resolvePaymentAllocations} from './paymentAllocations';
import {allowedCostItems} from '../services/formCatalog';

export const FINANCIAL_PENDING_PREFIX='post-approval:unilateral-financial:';
type Kind='iptu'|'costs'|'refund'|'review';
export type FinancialRequirement={id:string;label:string;blockingReview?:boolean;required:number;paid:number;registered:number;remaining:number;review:boolean;fingerprint:string;done:boolean;detail:string};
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
 // A distribuição canônica vigente prevalece sobre valores históricos de CSV,
 // IPTU legado, custas antigas e provisionado anterior. Não recompor uma
 // distribuição impossível misturando máximos de fontes de épocas distintas.
 const canonical=canonicalDistratoAllocation(task);
 const base=canonical?cents(canonical.base):typeof a.refundBaseAmount==='number'&&Number.isFinite(a.refundBaseAmount)?cents(a.refundBaseAmount):typeof d.totalPaidAmount==='number'&&typeof d.calculatedRetentionAmount==='number'?Math.max(0,cents(d.totalPaidAmount)-cents(d.calculatedRetentionAmount)):cents(summary?.allocationBase);
 const iptu=canonical?cents(canonical.iptu):Math.max(cents(summary?.allocationRows[0]?.amount),cents(d.outstandingIptuAmount),cents(fiscal.iptuAmount),cents(a.iptuPaymentAmount));
 const costs=canonical?cents(canonical.costs):Math.max(cents(summary?.allocationRows[1]?.amount),cents(d.outstandingSaleCostsAmount),cents(summary?.importedFinancials?.costs),administrativeCostItems(admin,task.category).reduce((s,i)=>s+cents(i.amount),0));
 const indicated=Boolean(a.hasIptuPayment||a.iptuYearsDescription?.trim()||a.iptuPaymentAmount||fiscal.unverifiedLegacyIptu||(!fiscal.hasCalculatedSource&&cents(a.iptuPendingAmount)>0)||(!fiscal.hasCalculatedSource&&cents(a.iptuBaseValue)>0)||fiscal.iptu.error||admin.iptuRevenueItems.some(i=>cents(i.amount)>0&&i.useCalculationDate===true&&!admin.calculationDate));
 const refund=canonical?cents(canonical.provisioned):Math.max(cents(summary?.finalAmount),cents(a.provisionedRefundAmount));
 const iptuRequired=Math.min(base,iptu);
 const costsRequired=Math.min(Math.max(0,base-iptuRequired),costs);
 const entries=task.paymentEntries||[];
 const counts:Record<Kind,number>={iptu:0,costs:0,refund:0,review:0};
 const registered:Record<Kind,number>={iptu:0,costs:0,refund:0,review:0};
 const seen=new Set<string>();const paymentKeys=new Set<string>();let ambiguous=false;
 for(const p of entries){
  if(p.status==='cancelado')continue;
  const k=kind(p);
  if(!k){if(p.amountCents>0)ambiguous=true;continue;}
  if(seen.has(p.id))continue;
  seen.add(p.id);
  const key=JSON.stringify([k,p.sourceId||'',p.parcel,p.processNumber?.trim(),p.amountCents,p.plannedDate||p.paidDate]);
  if(paymentKeys.has(key)){ambiguous=true;continue;}
  paymentKeys.add(key);
  if(hasRegisteredPaymentData(p))registered[k]+=p.amountCents;
  if(paidEntry(p))counts[k]+=p.amountCents;
 }
 // Accept the saved allocation metadata as confirmation of registration,
 // not as proof of settlement. Detailed records (even canceled ones) take
 // precedence so a partial/canceled payment cannot be revived by stale metadata.
 let sources:ReturnType<typeof processPaymentSources>=[];
 let sourceError=false;
 try{sources=processPaymentSources(task);}catch{sourceError=true;}
 // A revisão não pode recusar pagamentos que a própria fonte operacional
 // já confirmou. Se todas as obrigações atuais estão registradas, usar
 // exatamente essas obrigações, sem recriar exigências por máximos legados.
 const groups=(['iptu','costs','refund'] as const).map(k=>({
  kind:k,rows:sources.filter(row=>row.id===k||(k==='refund'&&row.id.startsWith('refund:'))),
 }));
 const sourceHasAllCurrentAmounts=!!summary&&groups.every(g=>{
  const amount=g.kind==='refund'?summary?.finalAmount:summary?.allocationRows[g.kind==='iptu'?0:1]?.amount;
  return cents(amount)===0||g.rows.length>0;
 });
 const sourceRegistrations=sources.map(row=>paymentSourceRegistration(row,entries));
 if(!sourceError&&sourceHasAllCurrentAmounts&&sources.length>0&&sourceRegistrations.every(r=>r.done)&&entries.filter(p=>p.status!=='cancelado').every(hasRegisteredPaymentData)){
  const labels={iptu:'Completar dados de pagamento do IPTU',costs:'Completar dados de pagamento das custas',refund:'Completar dados de restituição ao titular'};
  return groups.filter(g=>g.rows.length>0).map(g=>{
   const required=g.rows.reduce((sum,row)=>sum+row.amountCents,0);
   const saved=g.rows.reduce((sum,row)=>sum+paymentSourceRegistration(row,entries).registered,0);
   return {id:FINANCIAL_PENDING_PREFIX+g.kind,label:labels[g.kind],required,paid:counts[g.kind],registered:saved,remaining:0,review:false,fingerprint:JSON.stringify(g.rows),done:true,detail:'Dados confirmados automaticamente pela mesma origem do controle de pagamentos.'};
  });
 }
 const allocations=resolvePaymentAllocations(task);
 const requiredByKind={iptu:iptuRequired,costs:costsRequired,refund};
 for(const k of ['iptu','costs','refund'] as const){
  const group=sources.filter(row=>row.id===k||(k==='refund'&&row.id.startsWith('refund:')));
  const related=entries.filter(p=>kind(p)===k);
  if(related.length)continue;
  if(group.length){
   for(const row of group)if(validPaymentReference(row.processNumber)&&validPaymentDay(row.dueDate))registered[k]+=row.amountCents;
  }else{
   const p=allocations[k==='refund'?'provisioned':k];
   // A single allocation cannot confirm an unspecified multi-installment refund.
   if(k==='refund'&&(a.refundInstallmentsCount||0)>1)continue;
   if(p&&validPaymentReference(p.paymentProcessNumber)&&validPaymentDay(p.paymentDate)){
    registered[k]=p.amount===undefined?requiredByKind[k]:cents(p.amount);
   }
  }
 }
 const result:FinancialRequirement[]=[];
 const add=(k:Kind,label:string,required:number,detail:string,review=false,extra:unknown=null)=>{
  const id=FINANCIAL_PENDING_PREFIX+k;
  const fingerprint=JSON.stringify([base,iptu,costs,refund,indicated,extra]);
  const prior=(task.pendings||[]).find(p=>p.id===id);
  // Existing documented financial reviews remain auditable; no new manual
  // confirmation is needed for data already present in the source modules.
  const manual=review&&prior?.status==='concluida'&&!!prior.completedAt&&Boolean(prior.notes?.startsWith('Conferência financeira '+fingerprint+' | ')&&prior.notes.slice(('Conferência financeira '+fingerprint+' | ').length).trim());
  const hardBlock=review&&(!summary||sourceError||refund+iptuRequired+costsRequired>base||ambiguous);
  result.push({id,label,required,paid:counts[k],registered:registered[k],remaining:Math.max(0,required-registered[k]),review:review&&!hardBlock,blockingReview:hardBlock,fingerprint,done:review?!hardBlock&&!!manual:registered[k]>=required,detail});
 };
 if(iptuRequired>0)add('iptu','Completar dados de pagamento do IPTU',iptuRequired,'Confirmação automática pelos valores, datas e números de processos de pagamento cadastrados.');
 if(costsRequired>0)add('costs','Completar dados de pagamento das custas',costsRequired,'Confirmação automática pelos valores, datas e números de processos de pagamento cadastrados.');
 if(refund>0)add('refund','Completar dados de restituição ao titular',refund,'Todas as parcelas devem possuir valor, data e número de processo de pagamento.');
 // Dados cadastrais suficientes encerram a revisão histórica; não são prova de quitação.
 const paymentDataComplete=result.length>0&&result.every(r=>r.done)&&!!summary&&!sourceError&&!ambiguous;
 const reviewReasons=[
  !summary||sourceError||(!task.adminCancellationData&&!task.distratoData)?'Cálculo financeiro inválido ou indisponível.':'',
  !canonical&&!paymentDataComplete&&indicated&&iptu===0?'IPTU indicado sem valor apurado.':'',
  !canonical&&!paymentDataComplete&&fiscal.unverifiedLegacyIptu&&!(iptu>=cents(fiscal.legacyIptuAmount)&&registered.iptu>=iptuRequired&&iptuRequired>0)?'IPTU legado sem valor de origem confirmado.':'',
  // Saldos superiores à base são demonstrados nos dados de origem; não
  // exigem nova confirmação manual se o valor financiável foi registrado.
  ambiguous?'Pagamentos com finalidade/origem não identificada.':'',
  !paymentDataComplete&&refund+iptuRequired+costsRequired>base?'Distribuição financeira superior à base disponível: conferir os valores de origem.':'',

 ].filter(Boolean);
 if(reviewReasons.length)add('review','Corrigir dados financeiros de origem',0,reviewReasons.join(' '),true,[reviewReasons,a.iptuYearsDescription,a.iptuPendingAmount,a.iptuRevenueItems,a.costRevenueItems,a.hasIptuPayment,entries.map(p=>[p.id,p.sourceId,p.purpose,p.amountCents,p.status,p.paidDate,p.proof])]);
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
