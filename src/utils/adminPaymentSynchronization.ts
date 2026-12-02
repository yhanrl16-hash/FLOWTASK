import type {ProcessTask,ProcessPaymentEntry} from '../types';
import {processPaymentSources} from './processPaymentSources';
import {resolvePaymentAllocations,legacyProvisionedPayment,isPaymentScheduleConfirmed,PAYMENT_ALLOCATION_KEYS,type PaymentAllocationKey,type PaymentAllocationDetails} from './paymentAllocations';
import {validPaymentDay} from './paymentEntries';

const keyOf=(id:string):PaymentAllocationKey|undefined=>id==='iptu'||id==='costs'?id:/^refund:\d+$/.test(id)?'provisioned':undefined;
const active=(entries:ProcessPaymentEntry[],key:PaymentAllocationKey)=>entries.filter(r=>r.status!=='cancelado'&&keyOf(r.sourceId||'')===key);
const text=(s:string|undefined)=>(s||'').trim();
const metadata=(p:PaymentAllocationDetails|undefined)=>[text(p?.paymentProcessNumber),text(p?.paymentDate)];
const eq=(a:unknown,b:unknown)=>JSON.stringify(a)===JSON.stringify(b);
const supported=(t:ProcessTask)=>t.category==='Distrato Unilateral'||t.category==='Distrato Bilateral';
export function isSplitPaymentAllocation(task:ProcessTask,key:PaymentAllocationKey){
 return active(task.paymentEntries||[],key).length>1||processPaymentSources(task).filter(s=>keyOf(s.id)===key).length>1;
}
/** Mirror only metadata, never create a second obligation or infer a payment. */
export function paymentAllocationsFromEntries(task:ProcessTask){
 const allocations=resolvePaymentAllocations(task);
 if(!supported(task))return allocations;
 const entries=task.paymentEntries||[];
 for(const key of PAYMENT_ALLOCATION_KEYS){
  const linked=active(entries,key);
  if(!linked.length)continue;
  const previous=allocations[key];
  const numbers=[...new Set(linked.map(r=>text(r.processNumber)).filter(Boolean))];
  const dates=[...new Set(linked.map(r=>text(r.plannedDate)))];
  const number=numbers.join(' / '),date=dates.length===1?dates[0]:'';
  allocations[key]={...previous,paymentProcessNumber:number,paymentDate:date,
   scheduleConfirmed:isPaymentScheduleConfirmed({paymentDate:date,paymentProcessNumber:number})};
 }
 return allocations;
}

/** Reconcile after the three-way merge, using the actual committed previous task.
 * A single whole source may be linked by ADM; a split is edited at its detailed
 * payment rows to avoid overwriting distinct references or distributing money.
 */
export function synchronizeAdminPaymentRecords(previous:ProcessTask,next:ProcessTask,at:string,actor:string):ProcessTask{
 if(!supported(next))return next;
 const oldAlloc=resolvePaymentAllocations(previous),newAlloc=resolvePaymentAllocations(next);
 const oldEntries=previous.paymentEntries||[],entries=[...(next.paymentEntries||[])];
 const sources=processPaymentSources(next);
 let touched=false;
 for(const key of PAYMENT_ALLOCATION_KEYS){
  const before=oldAlloc[key],after=newAlloc[key];
  const oldLinks=active(oldEntries,key),links=active(entries,key);
  const entryChanged=!eq(oldLinks,links);
  const allocationChanged=!eq(metadata(before),metadata(after));
  if(entryChanged){
   // Never resolve conflicting simultaneous edits by guessing.
   if(allocationChanged){
    const projection=paymentAllocationsFromEntries({...next,paymentEntries:entries})[key];
    if(links.length&&!eq(metadata(after),metadata(projection)))throw Error('Conflito entre Pagamento e Cancelamento ADM: confira '+key+'.');
   }
   if(!links.length&&oldLinks.length){newAlloc[key]={...after,paymentDate:'',paymentProcessNumber:'',scheduleConfirmed:false};touched=true;}
   else if(links.length){
    const projection=paymentAllocationsFromEntries({...next,paymentAllocations:newAlloc,paymentEntries:entries})[key];
    if(projection){newAlloc[key]=projection;touched=true;}
   }
   continue;
  }
  if(!allocationChanged)continue;
  touched=true;
  const group=sources.filter(s=>keyOf(s.id)===key);
  if(links.length>1||group.length>1)throw Error('Há parcelas/vínculos distintos em '+key+'. Edite os números e datas individualmente na aba Pagamento.');
  if(!after)continue;
  const number=text(after.paymentProcessNumber),date=text(after.paymentDate);
  if(date&&!validPaymentDay(date))throw Error('Data de pagamento inválida.');
  if(links.length===1){
   const row=links[0];
   if(row.status==='pago')throw Error('Pagamento liquidado: altere a referência pela aba Pagamento, preservando o comprovante.');
   if(!number)throw Error('Para cancelar um vínculo já cadastrado, utilize a aba Pagamento.');
   entries[entries.findIndex(r=>r.id===row.id)]={...row,processNumber:number,plannedDate:date,updatedAt:at,updatedBy:actor};
  }else if(number&&group.length===1){
   const s=group[0];
   // A standalone payment might already represent this obligation. Do not
   // silently count it again; require reconciliation in the detailed panel.
   const samePurpose=entries.some(r=>!r.sourceId&&r.status!=='cancelado'&&r.purpose.trim().toLowerCase()===s.purpose.trim().toLowerCase());
   if(samePurpose)throw Error('Existe pagamento avulso para '+s.purpose+'. Confira o vínculo na aba Pagamento antes de salvar.');
   entries.push({id:'adm-payment:'+s.id+':'+at,sourceId:s.id,parcel:s.parcel,purpose:s.purpose,amountCents:s.amountCents,plannedDate:date,processNumber:number,status:'programado',paidDate:'',proof:'',updatedAt:at,updatedBy:actor});
  }
 }
 if(!touched)return next;
 return {...next,paymentAllocations:newAlloc,...legacyProvisionedPayment(newAlloc),paymentEntries:entries};
}
