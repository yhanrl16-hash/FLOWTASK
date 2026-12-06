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
 const initial=allowInitialReplication&&source&&entry.status==='programado'&&entry.amountCents===source.amountCents
  &&validPaymentReference(entry.processNumber)&&!validPaymentReference(existing?.processNumber)&&!validPaymentReference(source.processNumber)
  &&original.filter(row=>row.sourceId===source.id).every(row=>row.id===entry.id);
 let replicated=0;
 if(initial){
  const linked=new Set(original.map(row=>row.sourceId).filter(Boolean));
  for(const row of sources){
   if(row.id===entry.sourceId||validPaymentReference(row.processNumber)||!Number.isSafeInteger(row.amountCents)||row.amountCents<=0)continue;
   const prior=original.filter(record=>record.sourceId===row.id);
   if(linked.has(row.id)){
    const blank=prior.length===1?prior[0]:undefined;
    if(!blank||blank.status!=='programado'||blank.amountCents!==row.amountCents||validPaymentReference(blank.processNumber))continue;
    const changed={...blank,processNumber:entry.processNumber,updatedAt:entry.updatedAt,updatedBy:entry.updatedBy};
    const error=validatePaymentEntry(changed,next);if(error)return fail('Não foi possível replicar a parcela '+row.parcel+': '+error);
    next[next.findIndex(record=>record.id===blank.id)]=changed;replicated++;continue;
   }
   const copy:ProcessPaymentEntry={id:newId(),sourceId:row.id,parcel:row.parcel,purpose:row.purpose,amountCents:row.amountCents,plannedDate:row.dueDate,processNumber:entry.processNumber,status:'programado',paidDate:'',proof:'',updatedAt:entry.updatedAt,updatedBy:entry.updatedBy};
   const error=validatePaymentEntry(copy,next);
   if(error)return fail('Não foi possível replicar a parcela '+row.parcel+': '+error);
   next.push(copy);linked.add(row.id);replicated++;
  }
 }
 return {entries:next,replicated,error:null};
}

/** Only full, scheduled links or unlinked positive sources can be selected.
 * Paid, canceled, partial and multiple links must be handled individually. */
export function selectablePaymentReferenceSources(records:readonly ProcessPaymentEntry[],sources:readonly PaymentSourceRow[]){
 return sources.flatMap(row=>{
  if(!Number.isSafeInteger(row.amountCents)||row.amountCents<=0)return [];
  const links=records.filter(r=>r.sourceId===row.id);
  if(!links.length)return [{row,current:row.processNumber}];
  if(links.length!==1||links[0].status!=='programado'||links[0].amountCents!==row.amountCents)return [];
  return [{row,current:links[0].processNumber}];
 });
}
export function planSelectedPaymentReferences(records:readonly ProcessPaymentEntry[],sources:readonly PaymentSourceRow[],selected:readonly string[],number:string,actor:string,at:string,newId:()=>string):Plan{
 const original=[...records];
 const fail=(error:string):Plan=>({entries:original,replicated:0,error});
 const reference=number.trim();
 if(!validPaymentReference(reference)||reference.length>120||/[\u0000-\u001f\u007f]/.test(reference))return fail('Informe um número válido (até 120 caracteres).');
 const ids=new Set(selected);
 if(!ids.size)return fail('Selecione pelo menos uma parcela.');
 const eligible=selectablePaymentReferenceSources(records,sources).filter(item=>ids.has(item.row.id));
 if(eligible.length!==ids.size)return fail('Uma parcela selecionada não está mais disponível. Confira os vínculos.');
 const next=[...original];let replicated=0;
 for(const {row} of eligible){
  const existing=next.find(r=>r.sourceId===row.id);
  if(existing?.processNumber===reference)continue;
  const entry:ProcessPaymentEntry=existing?{...existing,processNumber:reference,updatedAt:at,updatedBy:actor}:{id:newId(),sourceId:row.id,parcel:row.parcel,purpose:row.purpose,amountCents:row.amountCents,plannedDate:row.dueDate,processNumber:reference,status:'programado',paidDate:'',proof:'',updatedAt:at,updatedBy:actor};
  const error=validatePaymentEntry(entry,next);if(error)return fail(error);
  if(existing)next[next.findIndex(r=>r.id===existing.id)]=entry;else next.push(entry);
  replicated++;
 }
 return {entries:next,replicated,error:null};
}
