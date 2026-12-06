import type {ProcessPaymentEntry} from '../types';
import type {PaymentSourceRow} from './processPaymentSources';
import {validPaymentDay,validatePaymentEntry} from './paymentEntries';
type Plan={entries:ProcessPaymentEntry[];changed:number;error:string|null};
const series=(id:string|undefined)=>/^(applicant|lawyer|refund):([1-9]\d*)$/.exec(id||'');
export function monthlyPaymentDay(anchor:string,months:number):string{
 if(!validPaymentDay(anchor)||!Number.isSafeInteger(months)||months<0||months>240)return '';
 const [year,month,day]=anchor.split('-').map(Number);
 const start=new Date(0);start.setUTCFullYear(year,month-1+months,1);
 const last=new Date(start.getTime());last.setUTCMonth(last.getUTCMonth()+1,0);
 start.setUTCDate(Math.min(day,last.getUTCDate()));
 const result=start.toISOString().slice(0,10);return validPaymentDay(result)?result:'';
}
/** Reagendamento operacional, sem alterar vencimentos contratuais ou valores.
 * Cascata somente em vínculos integrais programados da mesma série. */
export function planPaymentDateChange(records:readonly ProcessPaymentEntry[],sources:readonly PaymentSourceRow[],id:string,date:string,cascade:boolean,actor:string,at:string):Plan{
 const original=[...records];
 const fail=(error:string):Plan=>({entries:original,changed:0,error});
 if(!validPaymentDay(date))return fail('Informe uma data de pagamento válida.');
 const anchor=original.find(r=>r.id===id);
 if(!anchor||anchor.status!=='programado')return fail('Somente pagamentos programados podem ser reagendados.');
 const group=series(anchor.sourceId),origin=sources.find(row=>row.id===anchor.sourceId);
 const full=!!origin&&anchor.amountCents===origin.amountCents&&original.filter(r=>r.sourceId===origin.id).length===1;
 const propagate=Boolean(cascade&&group&&full);
 let changed=0;
 const next=original.map(record=>{
  if(record.id===id){
   if(record.plannedDate===date&&Boolean(record.plannedDateManual)===!propagate)return record;
   changed++;return {...record,plannedDate:date,plannedDateManual:!propagate,updatedAt:at,updatedBy:actor};
  }
  if(!propagate||!group||record.status!=='programado'||record.plannedDateManual)return record;
  const target=series(record.sourceId);
  if(!target||target[1]!==group[1]||Number(target[2])<=Number(group[2]))return record;
  const source=sources.find(row=>row.id===record.sourceId);
  if(!source||record.amountCents!==source.amountCents||original.filter(r=>r.sourceId===source.id).length!==1)return record;
  const plannedDate=monthlyPaymentDay(date,Number(target[2])-Number(group[2]));
  if(!plannedDate||plannedDate===record.plannedDate)return record;
  changed++;return {...record,plannedDate,plannedDateManual:false,updatedAt:at,updatedBy:actor};
 });
 for(let i=0;i<next.length;i++){if(next[i]!==original[i]){const error=validatePaymentEntry(next[i],next);if(error)return fail(error);}}
 return {entries:next,changed,error:null};
}
export function planPaymentNoteChange(records:readonly ProcessPaymentEntry[],id:string,notes:string,actor:string,at:string):Plan{
 const original=[...records],record=original.find(r=>r.id===id);
 if(!record||record.status==='cancelado'||notes.length>4000)return {entries:original,changed:0,error:'Observação inválida ou pagamento cancelado.'};
 if((record.notes||'')===notes)return {entries:original,changed:0,error:null};
 return {entries:original.map(r=>r.id===id?{...r,notes,updatedAt:at,updatedBy:actor}:r),changed:1,error:null};
}
