import type {ProcessPaymentEntry} from '../types';
import type {PaymentSourceRow} from './processPaymentSources';
import {validatePaymentEntry,validPaymentReference} from './paymentEntries';

type Plan={entries:ProcessPaymentEntry[];replicated:number;error:string|null};
/** Primeiro vínculo integral por número preenche apenas origens livres.
 * Referências existentes, vínculos parciais e cancelados são preservados.
 * Edições de vínculos existentes são individuais. */
export function planPaymentReferenceSave(records:readonly ProcessPaymentEntry[],sources:readonly PaymentSourceRow[],entry:ProcessPaymentEntry,allowInitialReplication:boolean,newId:()=>string):Plan{
 const original=[...records];
 const fail=(error:string):Plan=>({entries:original,replicated:0,error});
 const issue=validatePaymentEntry(entry,original);
 if(issue)return fail(issue);
 const existing=original.find(row=>row.id===entry.id);
 const next=original.map(row=>row.id===entry.id?entry:row);
 if(!existing)next.push(entry);
 const source=sources.find(row=>row.id===entry.sourceId);
 const initial=allowInitialReplication&&!existing&&source&&entry.status==='programado'&&entry.amountCents===source.amountCents
  &&validPaymentReference(entry.processNumber)
  &&!original.some(row=>row.status!=='cancelado'&&validPaymentReference(row.processNumber))
  &&!sources.some(row=>validPaymentReference(row.processNumber));
 let replicated=0;
 if(initial){
  const linked=new Set(original.map(row=>row.sourceId).filter(Boolean));
  for(const row of sources){
   if(row.id===entry.sourceId||linked.has(row.id)||validPaymentReference(row.processNumber)||!Number.isSafeInteger(row.amountCents)||row.amountCents<=0)continue;
   const copy:ProcessPaymentEntry={id:newId(),sourceId:row.id,parcel:row.parcel,purpose:row.purpose,amountCents:row.amountCents,plannedDate:row.dueDate,processNumber:entry.processNumber,status:'programado',paidDate:'',proof:'',updatedAt:entry.updatedAt,updatedBy:entry.updatedBy};
   const error=validatePaymentEntry(copy,next);
   if(error)return fail('Não foi possível replicar a parcela '+row.parcel+': '+error);
   next.push(copy);linked.add(row.id);replicated++;
  }
 }
 return {entries:next,replicated,error:null};
}
