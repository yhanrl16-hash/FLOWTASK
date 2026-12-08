import type {ProcessTask} from '../types';
import {resolvePaymentAllocations,PAYMENT_ALLOCATION_KEYS} from './paymentAllocations';
import {validPaymentReference} from './paymentDataValidation';

export function splitPaymentReferences(value:string){
 return value.split(/\s*(?:[,;\n\r|]+|\s+E\s+|\s+OU\s+|\s+\/\s+)\s*/i).map(v=>v.trim()).filter(validPaymentReference);
}
const key=(v:string)=>v.trim().toUpperCase();
export function distinctPaymentReferences(value:string){
 return [...new Map(splitPaymentReferences(value).map(v=>[key(v),v])).values()];
}
export type PaymentReferenceHit={reference:string;task:ProcessTask;source:string;status:string;date:string;amountCents:number|null;recordId:string};
export function indexPaymentReferences(tasks:readonly ProcessTask[]):PaymentReferenceHit[]{
 const rows:PaymentReferenceHit[]=[];
 for(const task of tasks){
  const entries=task.paymentEntries||[];
  const add=(value:string|undefined,source:string,status:string,date:string,amountCents:number|null,recordId:string)=>{
   for(const reference of distinctPaymentReferences(value||''))rows.push({reference,task,source,status,date,amountCents,recordId});
  };
  for(const [i,e] of entries.entries())add(e.processNumber,e.purpose||'Registro de pagamento',e.status,e.plannedDate,Number.isSafeInteger(e.amountCents)?e.amountCents:null,e.id||'entry:'+i);
  const allocations=resolvePaymentAllocations(task);
  for(const k of PAYMENT_ALLOCATION_KEYS){
   const a=allocations[k];
   // An existing detailed record, including a canceled one, supersedes its legacy mirror.
   if(!a||entries.some(e=>k==='provisioned'?/^refund:\d+$/.test(e.sourceId||''):e.sourceId===k))continue;
   add(a.paymentProcessNumber,({iptu:'IPTU',costs:'Custas',provisioned:'Provisionado'} as const)[k],'referência de origem',a.paymentDate,typeof a.amount==='number'&&Number.isFinite(a.amount)?Math.round(a.amount*100):null,'allocation:'+k);
  }
 }
 return rows;
}
export function filterPaymentReferences(rows:readonly PaymentReferenceHit[],query:string,mode:'exact'|'partial',includeCanceled=false){
 const terms=distinctPaymentReferences(query).map(key);
 if(!terms.length)return [];
 return rows.filter(r=>(includeCanceled||r.status!=='cancelado')&&terms.some(q=>mode==='exact'?key(r.reference)===q:key(r.reference).includes(q)));
}
export function paymentReferenceOccurrences(value:string){
 const tokens=splitPaymentReferences(value);
 return distinctPaymentReferences(value).map(reference=>({reference,count:tokens.filter(t=>key(t)===key(reference)).length}));
}

/** UAU: Num_Proc é numérico. Não extrair dígitos de referências inválidas
 * nem permitir operadores ou texto digitados pelo usuário dentro da expressão. */
export type UauPaymentFilterField='Dados_Proc.Num_Proc'|'NumProc_Pag';
export function buildUauPaymentFilter(value:string,field:UauPaymentFilterField='Dados_Proc.Num_Proc'){
 const tokens=value.split(/\s*(?:[,;\n\r|]+|\s+E\s+|\s+OU\s+|\s+OR\s+|\s+\/\s+)\s*/i).map(v=>v.trim()).filter(Boolean);
 const invalid=tokens.filter(v=>!/^\d+$/.test(v)||/^0+$/.test(v));
 const numbers=[...new Set(tokens.filter(v=>/^\d+$/.test(v)&&!/^0+$/.test(v)).map(v=>v.replace(/^0+/,'') ))].sort((a,b)=>a.length-b.length||a.localeCompare(b));
 const column=field==='NumProc_Pag'?'NumProc_Pag':'Dados_Proc.Num_Proc';
 const expression=invalid.length?'':numbers.map(n=>'( '+column+' = '+n+' )').join(' OR ');
 return {numbers,invalid,expression};
}
