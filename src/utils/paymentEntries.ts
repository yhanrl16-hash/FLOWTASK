import type {ProcessPaymentEntry} from '../types';
export function validPaymentDay(date:string):boolean {
 if(!/^\d{4}-\d{2}-\d{2}$/.test(date))return false;
 const d=new Date(date+'T00:00:00Z');
 return Number.isFinite(d.getTime())&&d.toISOString().slice(0,10)===date;
}
export const validPaymentReference=(v:string|undefined)=>Boolean(v?.trim()&&!/^(?:-|0+|n\/?a|não informado|nao informado|pendente|a definir)$/i.test(v.trim()));
export const hasRegisteredPaymentData=(entry:ProcessPaymentEntry)=>entry.status!=='cancelado'&&Number.isSafeInteger(entry.amountCents)&&entry.amountCents>0&&validPaymentReference(entry.processNumber)&&(validPaymentDay(entry.plannedDate)||(entry.status==='pago'&&validPaymentDay(entry.paidDate)));
export function validatePaymentEntry(entry:ProcessPaymentEntry,others:ProcessPaymentEntry[]):string|null {
 if(!entry.parcel.trim()||!entry.purpose.trim()||!entry.processNumber.trim())return 'Informe parcela, finalidade e número do processo.';
 if(!Number.isSafeInteger(entry.amountCents)||entry.amountCents<=0)return 'Informe um valor positivo válido.';
 // A linked payment can have its reference recorded before scheduling.
 if(!validPaymentDay(entry.plannedDate)&&!(entry.plannedDate===''&&Boolean(entry.sourceId?.trim())&&entry.status!=='pago'))return 'Informe uma data prevista válida.';
 if(entry.status==='pago'&&(!validPaymentDay(entry.paidDate)||!entry.proof.trim()))return 'Informe data efetiva e referência do comprovante.';
 if(entry.status!=='cancelado'&&others.some(r=>r.id!==entry.id&&r.status!=='cancelado'&&r.parcel.trim()===entry.parcel.trim()&&r.processNumber.trim().toLowerCase()===entry.processNumber.trim().toLowerCase()&&r.purpose.trim().toLowerCase()===entry.purpose.trim().toLowerCase()&&r.plannedDate===entry.plannedDate&&r.amountCents===entry.amountCents))return 'Já existe um registro com os mesmos dados.';
 return null;
}
export function summarizePaymentEntries<T extends ProcessPaymentEntry>(entries:T[]){
 const groups=new Map<string,{date:string;totalCents:number;paidCents:number;pendingCents:number;entries:T[]}>();
 for(const entry of entries){
  if(entry.status==='cancelado'||!Number.isSafeInteger(entry.amountCents)||entry.amountCents<=0)continue;
  const date=entry.plannedDate;
  const group=groups.get(date)||{date,totalCents:0,paidCents:0,pendingCents:0,entries:[]};
  group.entries.push(entry);group.totalCents+=entry.amountCents;
  if(entry.status==='pago')group.paidCents+=entry.amountCents;else group.pendingCents+=entry.amountCents;
  groups.set(date,group);
 }
 return [...groups.values()].sort((a,b)=>a.date.localeCompare(b.date));
}
