import type {ProcessTask} from '../types';
import {buildFinancialSummary} from './financialSummary';
import {resolvePaymentAllocations,PAYMENT_ALLOCATION_KEYS} from './paymentAllocations';
import {processPaymentSources} from './processPaymentSources';
import {taskNameWithSale,standardTaskName} from './processIdentity';
import {validPaymentDay} from './paymentEntries';
import {formatBRL} from './processCalculations';

const amount=(v:unknown)=>typeof v==='number'&&Number.isFinite(v)?Math.max(0,Math.round(v*100))/100:0;
const known=(v:unknown)=>typeof v==='number'&&Number.isFinite(v)&&v>=0;
const clean=(v:unknown)=>String(v??'').trim().replace(/\s+/g,' ');
const unique=(items:string[])=>[...new Set(items.filter(Boolean))];
const day=(v:string|undefined)=>v&&validPaymentDay(v)?v.split('-').reverse().join('/'):'NÃO INFORMADA';
const allocationKey=(id:string)=>id==='iptu'||id==='costs'?id:/^refund:\d+$/.test(id)?'provisioned':undefined;

/** Draft only. No CAPYS submission, payment confirmation or archive transition. */
export function buildCapysFinalizationComment(task:ProcessTask):string{
 const a=task.adminCancellationData,d=task.distratoData,g=task.agreementData;
 let summary:ReturnType<typeof buildFinancialSummary>|undefined;
 try{summary=buildFinancialSummary(task);}catch{/* Missing or invalid source must not be described as zero. */}
 const entries=(task.paymentEntries||[]).filter(p=>p.status!=='cancelado');
 const refund=task.category==='Acordo Jurídico'?g?.netAmountToReceive:summary?.provisioned;
 const refundKnown=known(refund)&&(task.category==='Acordo Jurídico'?known(g?.netAmountToReceive):Boolean(summary&&(known(a?.refundBaseAmount)||known(a?.provisionedRefundAmount)||known(summary.importedFinancials?.provisioned)||known(d?.totalToReceive)||known(a?.provisionedAmount))));
 const lines:string[]=[refundKnown?(amount(refund)>0?'TITULAR COM VALOR A RESTITUIR: '+formatBRL(amount(refund)):'TITULAR SEM VALORES A RECEBER'):'VALOR A RESTITUIR AO TITULAR NÃO CONFIRMADO — CONFERIR'];
 const iptu=Math.max(amount(d?.outstandingIptuAmount),amount(a?.iptuPaymentAmount),amount(a?.iptuPendingAmount),amount(g?.iptuPaymentAmount),amount(g?.iptuWithheldAmount),amount(summary?.allocationRows[0]?.amount));
 const periods=unique([clean(a?.iptuYearsDescription),clean(g?.iptuPaymentPeriod),clean(g?.iptuPeriod),...(a?.iptuRevenueItems||[]).filter(i=>amount(i.amount)>0).map(i=>clean(i.period)||clean(i.year))]);
 if(!periods.length&&iptu>0&&a?.calculationDate&&summary&&!summary.period.error&&summary.period.daysElapsed>0)periods.push(summary.period.startOfYearFormatted+' A '+summary.period.calcDateFormatted);
 const indicated=iptu>0||!!(amount(a?.iptuBaseValue)>0||a?.hasIptuPayment||g?.hasIptuPayment||periods.length||(a?.iptuRevenueItems||[]).some(i=>amount(i.amount)>0));
 const knownIptu=task.category==='Acordo Jurídico'?Boolean(g&&known(g.iptuWithheldAmount)&&g.hasIptuPayment===false):Boolean(summary&&!summary.period.error&&(known(d?.outstandingIptuAmount)||known(a?.iptuPendingAmount)||a?.hasIptuPayment===false));
 if(indicated){
  lines.push('DÉBITOS DE IPTU INFORMADOS NO PROCESSO — PERÍODO: '+(periods.join(' / ')||'NÃO INFORMADO — CONFERIR')+(iptu>0?' — VALOR INFORMADO: '+formatBRL(iptu):' — VALOR NÃO APURADO'));
 }else lines.push(knownIptu?'SEM DÉBITOS DE IPTU EM ABERTO INFORMADOS NO PROCESSO':'SITUAÇÃO DO IPTU NÃO CONFIRMADA — CONFERIR');
 const costs=Math.max(amount(d?.outstandingSaleCostsAmount),amount(summary?.allocationRows[1]?.amount),amount(summary?.importedFinancials?.costs));
 if(costs>0)lines.push('CUSTAS INFORMADAS: '+formatBRL(costs));
 if(amount(d?.outstandingDebtAmount)>0)lines.push('DÉBITOS REGISTRADOS NA TELA DE DISTRATO: '+formatBRL(amount(d?.outstandingDebtAmount)));
 const other=(a?.additionalRevenues||[]).filter(x=>amount(x.amount)>0&&!summary?.reconciledCosts.includes(x));
 for(const item of other)lines.push('OUTRO LANÇAMENTO: '+(clean(item.description)||'SEM DESCRIÇÃO')+(clean(item.period)?' ('+clean(item.period)+')':'')+' — '+formatBRL(amount(item.amount)));
 const refs:string[]=[];
 const add=(purpose:string,number:string,date:string|undefined,label:string)=>{
  if(!clean(number)&&!clean(date))return;
  refs.push('PROC DE PAGAMENTO '+clean(purpose)+': '+(clean(number)||'NÃO INFORMADO')+' — '+label+': '+day(date));
 };
 for(const p of entries){
  const paid=p.status==='pago'&&validPaymentDay(p.paidDate)&&Boolean(clean(p.proof)&&clean(p.processNumber));
  add(clean(p.purpose)+(clean(p.parcel)?' (PARCELA '+clean(p.parcel)+')':''),p.processNumber,paid?p.paidDate:p.plannedDate,paid?'DATA DO PAGAMENTO':'DATA PREVISTA / QUITAÇÃO NÃO CONFIRMADA');
 }
 let sources:ReturnType<typeof processPaymentSources>=[];
 try{sources=processPaymentSources(task);}catch{/* Use explicit references below. */}
 for(const s of sources){
  if((task.paymentEntries||[]).some(p=>p.sourceId===s.id))continue;
  add(s.purpose+' (PARCELA '+s.parcel+')',s.processNumber,s.dueDate,'DATA PREVISTA / QUITAÇÃO NÃO CONFIRMADA');
 }
 const allocations=resolvePaymentAllocations(task);
 for(const key of PAYMENT_ALLOCATION_KEYS){
  if((task.paymentEntries||[]).some(p=>allocationKey(p.sourceId||'')===key)||sources.some(s=>allocationKey(s.id)===key&&(s.processNumber||s.dueDate)))continue;
  const p=allocations[key];
  if(p)add(key==='iptu'?'IPTU':key==='costs'?'CUSTAS':'PROVISIONADO',p.paymentProcessNumber,p.paymentDate,'DATA PREVISTA / QUITAÇÃO NÃO CONFIRMADA');
 }
 if(refs.length)lines.push(...unique(refs));
 const identity=task.taskName?.trim()?taskNameWithSale(task):standardTaskName(task);
 lines.push(identity||'IDENTIFICAÇÃO DA TAREFA NÃO INFORMADA','PROCESSO ENCAMINHADO PARA ARQUIVO');
 return lines.join('\n').toLocaleUpperCase('pt-BR');
}
