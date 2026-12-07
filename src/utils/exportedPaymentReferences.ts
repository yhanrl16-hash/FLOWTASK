import type {ProcessTask} from '../types';
import {PAYMENT_ALLOCATION_KEYS,resolvePaymentAllocations} from './paymentAllocations';
import {validPaymentReference} from './paymentDataValidation';

/** References are identifiers, never amounts or inferred from comments. */
export function exportedPaymentReferences(task:ProcessTask):string {
 const entries=task.paymentEntries||[];
 const refs=new Map<string,string>();
 const add=(raw:string|undefined)=>{
  const ref=typeof raw==='string'?raw.trim():'';
  if(validPaymentReference(ref)&&!refs.has(ref.toLocaleLowerCase('pt-BR')))refs.set(ref.toLocaleLowerCase('pt-BR'),ref);
 };
 for(const entry of entries)if(entry.status!=='cancelado')add(entry.processNumber);
 // Detailed records (including canceled ones) take precedence over legacy allocation metadata.
 const canceled=new Set(entries.filter(e=>e.status==='cancelado').map(e=>String(e.processNumber||'').trim().toLocaleLowerCase('pt-BR')));
 const allocations=resolvePaymentAllocations(task);
 for(const key of PAYMENT_ALLOCATION_KEYS){
  if(entries.some(e=>key==='provisioned'?/^refund:\d+$/.test(e.sourceId||''):e.sourceId===key))continue;
  for(const ref of (allocations[key]?.paymentProcessNumber||'').split(/\s+\/\s+/)){
   if(!canceled.has(ref.trim().toLocaleLowerCase('pt-BR')))add(ref);
  }
 }
 return [...refs.values()].join(' / ');
}
