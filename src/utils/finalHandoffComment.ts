import type {ProcessTask,Stage} from '../types';
import {getAdministrativeRefund} from './refundDeductions';
import {canonicalDistratoAllocation} from './canonicalDistratoAllocation';
import {processPaymentSources} from './processPaymentSources';
import {resolvePaymentAllocations} from './paymentAllocations';
import {taskNameWithSale,standardTaskName} from './processIdentity';
import {validPaymentDay,validPaymentReference} from './paymentEntries';
import {formatBRL} from './processCalculations';
import {administrativeChargeSummary} from './administrativeCharges';
import {isOutsideClientResponsibility,normalizeSaleDate} from './revenueResponsibility';

const clean=(v:unknown)=>typeof v==='string'?v.trim().replace(/\s+/g,' '):'';
const norm=(v:string)=>v.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toUpperCase();
const known=(v:unknown):v is number=>typeof v==='number'&&Number.isFinite(v)&&v>=0;
const cents=(v:unknown)=>known(v)?Math.round(v*100):0;
const date=(v:string)=>validPaymentDay(v)?v.split('-').reverse().join('/'):'';
const unique=(items:string[])=>[...new Set(items.filter(Boolean))];
const fiscalNames=(v:string)=>{const n=norm(v);return unique([/\bIPTU\b/.test(n)?'IPTU':'',/\bLIXO\b/.test(n)?'LIXO':'',/\bCIP\b/.test(n)?'CIP':'',/HONORAR/.test(n)?'HONORÁRIOS':'']);};
type RevenueLabel={name:string;periods:string[]};
const revenue=(name:string,period=''):RevenueLabel=>({name:clean(name).toLocaleUpperCase('pt-BR'),periods:period?[clean(period)]:[]});
const itemLabels=(items:readonly {description:string;period?:string;year?:number}[]):RevenueLabel[]=>items.flatMap(item=>{
 const description=clean(item.description);
 const names=fiscalNames(description);
 const period=clean(item.period)||(Number.isInteger(item.year)?String(item.year):'');
 return (names.length?names:description?[description]:[]).map(name=>revenue(name,period));
});
function mergeLabels(items:RevenueLabel[]):RevenueLabel[]{
 const merged=new Map<string,RevenueLabel>();
 for(const item of items){
  if(!item.name)continue;
  const key=norm(item.name);
  const old=merged.get(key);
  if(old)old.periods=unique([...old.periods,...item.periods]);
  else merged.set(key,{name:item.name,periods:unique(item.periods)});
 }
 return [...merged.values()];
}
/** Compactar apenas exercícios explicitamente cadastrados; não preencher lacunas. */
function formatPeriods(periods:string[]):string{
 const years=new Set<number>(),other:string[]=[];
 for(const raw of periods){
  const value=norm(clean(raw));
  if(!value)continue;
  const tokens=value.split(/\s*(?:,|;|\bE\b)\s*/);
  if(tokens.every(token=>/^\d{4}(?:\s*(?:A|AT[EÉ]|[-–])\s*\d{4})?$/.test(token))){
   for(const token of tokens){
    const numbers=token.match(/\d{4}/g)!.map(Number);
    const start=numbers[0],end=numbers[1]??start;
    if(start>=1900&&end<=2199&&end>=start)for(let y=start;y<=end;y++)years.add(y);
    else other.push(token);
   }
  }else other.push(value);
 }
 const sorted=[...years].sort((a,b)=>a-b),ranges:string[]=[];
 for(let i=0;i<sorted.length;i++){
  const start=sorted[i];let end=start;
  while(sorted[i+1]===end+1){end=sorted[++i];}
  ranges.push(start===end?String(start):start+' A '+end);
 }
 return unique([...ranges,...other]).join(', ');
}
const renderLabels=(items:RevenueLabel[])=>mergeLabels(items).map(item=>{
 const period=formatPeriods(item.periods);
 return item.name+(period?' ('+period+')':'');
}).join(', ');
/** Classificação comprovada pela ficha, não pelo número de pagamento. */
function responsibilityLabels(task:Partial<ProcessTask>){
 const a=task.adminCancellationData;
 const client:RevenueLabel[]=[],company:RevenueLabel[]=[],shared:RevenueLabel[]=[];
 if(!a||!normalizeSaleDate(a.saleDate))return {client,company,shared};
 const fiscal=administrativeChargeSummary(a).iptu;
 for(const item of fiscal.itemResults){
  if(!item.responsibilityConfirmed||item.future||cents(item.totalAmount)<=0)continue;
  const labels=itemLabels([{...item,period:String(item.year)}]);
  (cents(item.clientAmount)>0&&cents(item.companyAmount)>0?shared:cents(item.clientAmount)>0?client:company).push(...labels);
 }
 for(const item of a.additionalRevenues||[]){
  if(!cents(item.amount))continue;
  if(isOutsideClientResponsibility(item,a.saleDate))company.push(...itemLabels([item]));
  else if(item.discountFromRefund)client.push(...itemLabels([item]));
 }
 return {client,company,shared};
}
/** Une referências idênticas, incluindo listas e intervalos numéricos inequívocos. */
function referenceParts(value:string):string[]{
 const tokens=value.trim().split(/\s*(?:,|;|\bE\b)\s*/i);
 if(!tokens.length||!tokens.every(t=>/^\d+(?:\s+A\s+\d+)?$/i.test(t)))return [value];
 const parts:string[]=[];
 for(const t of tokens){const [a,b]=t.split(/\s+A\s+/i);if(!b){parts.push(a);continue;}
  const start=Number(a),end=Number(b);if(!Number.isSafeInteger(start)||!Number.isSafeInteger(end)||end<start||end-start>250||a.startsWith('0')||b.startsWith('0'))return [value];
  for(let i=start;i<=end;i++)parts.push(String(i));
 }
 return unique(parts);
}
export function isFinalCommentStage(stage:Pick<Stage,'name'>&Partial<Stage>):boolean{
 if(stage.isCanceled)return false;
 if(/^(?:PROCESSO )?(?:FINALIZAD[OA]S?|CONCLUID[OA]S?)$/.test(norm(stage.name.trim())))return true;
 return !stage.isPaymentStage&&!stage.isApprovalStage&&Boolean(stage.isFinal||stage.sidebarGroup==='completed'||stage.sidebarGroups?.includes('completed'));
}
type Schedule={kinds:RevenueLabel[];day:string;number:string;paid:boolean};
/** Uma única fonte para CAPYS, conclusão e remessa. Não registra quitação,
 * não muda a etapa e não inventa valor, previsão ou número de pagamento. */
export function buildFinalHandoffComment(task:Partial<ProcessTask>,outcome:'auto'|'finalizado'|'pagamento'='auto'):string{
 const a=task.adminCancellationData,d=task.distratoData,g=task.agreementData;
 const isAgreement=task.category==='Acordo Jurídico';
 let financial:ReturnType<typeof getAdministrativeRefund>|undefined;
 try{if(task.category&&(a||d||g))financial=getAdministrativeRefund(task)}catch{/* Origem não confirmada. */}
 const refundKnown=isAgreement?known(g?.netAmountToReceive):Boolean(financial&&(known(a?.refundBaseAmount)||known(a?.provisionedRefundAmount)||known(a?.provisionedAmount)||known(d?.totalToReceive)||known(financial.importedFinancials?.provisioned)));
 const refund=refundKnown?cents(isAgreement?g?.netAmountToReceive:financial?.finalAmount):0;
 const entries=(task.paymentEntries||[]).filter(p=>p.status!=='cancelado'&&p.amountCents>0);
 const iptu=Math.max(cents(d?.outstandingIptuAmount),cents(a?.iptuPendingAmount),cents(a?.iptuPaymentAmount),cents(g?.iptuWithheldAmount),cents(g?.iptuPaymentAmount),cents(financial?.allocationRows[0]?.amount));
 const costs=Math.max(cents(d?.outstandingSaleCostsAmount),cents(financial?.allocationRows[1]?.amount),cents(financial?.importedFinancials?.costs));
 const waste=Math.max(cents(a?.wasteFeeAnnualAmount),cents(a?.wasteFeeProportionalAmount));
 const fees=cents(g?.lawyerFeesAmount);
 const fiscalItems=[...(a?.iptuRevenueItems||[]),...(a?.costRevenueItems||[]),...(a?.additionalRevenues||[])].filter(i=>cents(i.amount)>0);
 const iptuItems=(a?.iptuRevenueItems||[]).filter(i=>cents(i.amount)>0);
 const costItems=[...(a?.costRevenueItems||[]),...(a?.additionalRevenues||[])].filter(i=>cents(i.amount)>0);
 const taxLabels=mergeLabels([
  ...(iptu>0||a?.hasIptuPayment||g?.hasIptuPayment||clean(a?.iptuYearsDescription)?[revenue('IPTU',clean(a?.iptuYearsDescription)||clean(g?.iptuPaymentPeriod)||clean(g?.iptuPeriod))]:[]),
  ...(waste>0||clean(a?.wasteFeeYearsDescription)?[revenue('LIXO',clean(a?.wasteFeeYearsDescription))]:[]),
  ...itemLabels(iptuItems)
 ]);
 const costLabels=mergeLabels(itemLabels(costItems));
 const identifiedFiscalItems=fiscalItems.filter(i=>fiscalNames(clean(i.description)).length>0);
 const labels=mergeLabels([...taxLabels,...costLabels.filter(i=>fiscalNames(i.name).length>0),...(fees>0?[revenue('HONORÁRIOS')]:[]),...entries.flatMap(p=>fiscalNames(p.purpose).map(name=>revenue(name)))]);
 const taxKnown=isAgreement?Boolean(g&&known(g.iptuWithheldAmount)&&g.hasIptuPayment===false):Boolean(known(d?.outstandingIptuAmount)||known(a?.iptuPendingAmount)||a?.hasIptuPayment===false);
 const costsKnown=Boolean(known(d?.outstandingSaleCostsAmount)||known(financial?.importedFinancials?.costs)||a?.costRevenueItems!==undefined||(a?.hasIptuPayment===false&&known(a?.iptuPendingAmount))||isAgreement&&g);
 let sources:ReturnType<typeof processPaymentSources>=[];
 try{if(task.category&&(a||d||g))sources=processPaymentSources(task as ProcessTask)}catch{/* Preservar referências explícitas. */}
 const schedule:Schedule[]=[];
 const add=(kinds:RevenueLabel[],dayValue:string,numberValue:string,paid=false)=>{
  const row={kinds:kinds.length?kinds:[revenue('PAGAMENTO')],day:date(dayValue),number:validPaymentReference(numberValue)?clean(numberValue):'',paid};
  schedule.push(row);
 };
 const label=(purpose:string,sourceId?:string):RevenueLabel[]=>
  sourceId==='iptu'?(taxLabels.length?taxLabels:[revenue('IPTU')]):
  sourceId==='costs'?(costLabels.length?costLabels:[revenue('CUSTAS')]):
  sourceId?.startsWith('refund:')||sourceId?.startsWith('applicant:')?[revenue('RESTITUIÇÃO AO TITULAR')]:
  fiscalNames(purpose).length?fiscalNames(purpose).map(name=>revenue(name)):[revenue(clean(purpose))];
 for(const p of entries){const paid=p.status==='pago'&&validPaymentDay(p.paidDate)&&validPaymentReference(p.processNumber)&&Boolean(clean(p.proof));add(label(p.purpose,p.sourceId),paid?p.paidDate:p.plannedDate,p.processNumber,paid)}
 for(const s of sources){if((task.paymentEntries||[]).some(p=>p.sourceId===s.id))continue;add(label(s.purpose,s.id),s.dueDate,s.processNumber)}
 const allocations=resolvePaymentAllocations(task);
 const split=canonicalDistratoAllocation(task);
 const groups=[['iptu',split?split.iptu>0:iptu>0],['costs',split?split.costs>0:costs>0],['provisioned',refund>0]] as const;
 for(const [key,positive] of groups){
  if(!positive)continue;
  const matches=(id:string|undefined)=>key==='provisioned'?Boolean(id?.startsWith('refund:')||id?.startsWith('applicant:')):id===key;
  if((task.paymentEntries||[]).some(p=>matches(p.sourceId))||sources.some(s=>matches(s.id)))continue;
  const p=allocations[key];add(label(key==='provisioned'?'RESTITUIÇÃO AO TITULAR':key,key==='provisioned'?'refund:1':key),p?.paymentDate||'',p?.paymentProcessNumber||'');
 }
 const needsPayment=refund>0||iptu>0||costs>0||waste>0||fees>0||fiscalItems.length>0||entries.length>0||sources.length>0;
 const lines=[refundKnown?(refund>0?'VALOR A RECEBER: '+formatBRL(refund/100):'TITULAR SEM VALORES A RECEBER'):'VALOR A RECEBER: NÃO CONFIRMADO'];
 // O cabeçalho só complementa receitas/períodos que não aparecem nas linhas de pagamento.
 const responsibility=responsibilityLabels(task);
 const covered=mergeLabels([...responsibility.client,...responsibility.company,...responsibility.shared]);
 const coveredByResponsibility=(item:RevenueLabel)=>covered.some(row=>norm(row.name)===norm(item.name)&&(!item.periods.length||formatPeriods([...row.periods,...item.periods])===formatPeriods(row.periods)));
 if(responsibility.client.length)lines.push('RESPONSABILIDADE DO CLIENTE: '+renderLabels(responsibility.client));
 if(responsibility.company.length)lines.push('RESPONSABILIDADE DA EMPRESA: '+renderLabels(responsibility.company));
 if(responsibility.shared.length)lines.push('RESPONSABILIDADE COMPARTILHADA (PROPORCIONAL): '+renderLabels(responsibility.shared));
 const scheduledLabels=mergeLabels(schedule.flatMap(row=>row.kinds));
 const unscheduledLabels=labels.filter(item=>{
  if(coveredByResponsibility(item))return false;
  const scheduled=scheduledLabels.find(row=>norm(row.name)===norm(item.name));
  return !scheduled||Boolean(item.periods.length&&formatPeriods([...scheduled.periods,...item.periods])!==formatPeriods(scheduled.periods));
 });
 if(unscheduledLabels.length)lines.push('TRIBUTOS E DEMAIS ENCARGOS: '+renderLabels(unscheduledLabels));
 else if(!labels.length&&taxKnown&&costsKnown&&!needsPayment)lines.push('NÃO HÁ TRIBUTOS PENDENTES');
 else if(!labels.length&&(!taxKnown||!costsKnown))lines.push('SITUAÇÃO DOS TRIBUTOS: NÃO CONFIRMADA');
 if(costs>0&&!identifiedFiscalItems.length)lines.push('TOTAL DE CUSTAS: '+formatBRL(costs/100));
 const work=clean(task.enterprise)||clean(Object.entries(task.customFields||{}).find(([k])=>norm(k.trim())==='OBRA')?.[1]);
 // Um cabeçalho por situação e uma linha por data. Cada referência mantém
 // suas próprias finalidades e exercícios; nunca atribuir um período a outro pagamento.
 const byStatus=new Map<boolean,Map<string,Map<string,Schedule>>>();
 for(const row of schedule){
  const dates=byStatus.get(row.paid)||new Map<string,Map<string,Schedule>>();
  const references=dates.get(row.day)||new Map<string,Schedule>();
  for(const number of referenceParts(row.number)){
   const key=norm(number),previous=references.get(key);
   if(previous)previous.kinds=mergeLabels([...previous.kinds,...row.kinds]);
   else references.set(key,{...row,number,kinds:mergeLabels(row.kinds)});
  }
  dates.set(row.day,references);byStatus.set(row.paid,dates);
 }
 const dateKey=(day:string)=>day?day.split('/').reverse().join('-'):'9999-99-99';
 for(const paid of [false,true]){
  const dates=byStatus.get(paid);
  if(!dates?.size)continue;
  lines.push('',paid?'PAGAMENTOS COMPROVADOS:':'PAGAMENTOS PREVISTOS:');
  for(const [day,references] of [...dates].sort(([a],[b])=>dateKey(a).localeCompare(dateKey(b)))){
   const byKinds=new Map<string,string[]>();
   for(const row of references.values()){
    const kinds=renderLabels(row.kinds.map(item=>{
     const related=schedule.flatMap(s=>s.kinds).filter(k=>norm(k.name)===norm(item.name));
     const uniform=related.every(k=>formatPeriods(k.periods)===formatPeriods(item.periods));
     return uniform&&coveredByResponsibility(item)?{...item,periods:[]}:item;
    }));
    const refs=byKinds.get(kinds)||[];refs.push(row.number);byKinds.set(kinds,refs);
   }
   const details=[...byKinds].map(([kinds,refs])=>(refs.every(Boolean)?'PROC. '+unique(refs).join(', '):'PROC. NÃO INFORMADO')+' — '+kinds);
   lines.push((day||'DATA NÃO INFORMADA')+': '+details.join('; '));
  }
 }
 if(needsPayment&&!schedule.length)lines.push('','PAGAMENTOS PREVISTOS:','DATA NÃO INFORMADA: PROC. NÃO INFORMADO');
 const identity=clean(task.taskName)?taskNameWithSale(task as ProcessTask):standardTaskName(task as ProcessTask);
 const identification=identity||clean(task.processNumber)||clean(task.id)||'IDENTIFICAÇÃO DA TAREFA NÃO INFORMADA';
 // A obra aparece somente uma vez, na identificação ou em linha própria.
 const identityTokens=norm(identification).split(/[^A-Z0-9]+/).filter(Boolean).join(' ');
 const workTokens=norm(work).split(/[^A-Z0-9]+/).filter(Boolean).join(' ');
 if(needsPayment||schedule.length)lines.push('');
 if(workTokens&&!(' '+identityTokens+' ').includes(' '+workTokens+' '))lines.push('OBRA: '+work);
 lines.push(identification);
 lines.push('',outcome==='finalizado'?'PROCESSO FINALIZADO':outcome==='pagamento'?'PROCESSO ENCAMINHADO PARA PAGAMENTO':needsPayment?'PROCESSO ENCAMINHADO PARA ARQUIVO E PAGAMENTO':refundKnown&&taxKnown&&costsKnown?'PROCESSO ENCAMINHADO PARA ARQUIVO':'ENCAMINHAMENTO AO ARQUIVO — DADOS FINANCEIROS A CONFERIR');
 return lines.join('\n').toLocaleUpperCase('pt-BR');
}
