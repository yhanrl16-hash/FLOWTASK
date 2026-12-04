import type {ProcessTask,Stage} from '../types';
import {getAdministrativeRefund} from './refundDeductions';
import {processPaymentSources} from './processPaymentSources';
import {resolvePaymentAllocations} from './paymentAllocations';
import {taskNameWithSale,standardTaskName} from './processIdentity';
import {validPaymentDay,validPaymentReference} from './paymentEntries';
import {formatBRL} from './processCalculations';

const clean=(v:unknown)=>typeof v==='string'?v.trim().replace(/\s+/g,' '):'';
const norm=(v:string)=>v.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toUpperCase();
const known=(v:unknown):v is number=>typeof v==='number'&&Number.isFinite(v)&&v>=0;
const cents=(v:unknown)=>known(v)?Math.round(v*100):0;
const date=(v:string)=>validPaymentDay(v)?v.split('-').reverse().join('/'):'';
const unique=(items:string[])=>[...new Set(items.filter(Boolean))];
const fiscalNames=(v:string)=>{const n=norm(v);return unique([/\bIPTU\b/.test(n)?'IPTU':'',/\bLIXO\b/.test(n)?'LIXO':'',/\bCIP\b/.test(n)?'CIP':'',/HONORAR/.test(n)?'HONORÁRIOS':'']);};
export function isFinalCommentStage(stage:Pick<Stage,'name'>&Partial<Stage>):boolean{
 return !stage.isCanceled&&!stage.isPaymentStage&&!stage.isApprovalStage&&Boolean(stage.isFinal||stage.sidebarGroup==='completed'||stage.sidebarGroups?.includes('completed')||/^(?:PROCESSO )?(?:FINALIZAD[OA]S?|CONCLUID[OA]S?)$/.test(norm(stage.name.trim())));
}
type Schedule={kind:string;day:string;number:string;paid:boolean};
/** Uma única fonte para CAPYS, conclusão e remessa. Não registra quitação,
 * não muda a etapa e não inventa valor, previsão ou número de pagamento. */
export function buildFinalHandoffComment(task:Partial<ProcessTask>):string{
 const a=task.adminCancellationData,d=task.distratoData,g=task.agreementData;
 const isAgreement=task.category==='Acordo Jurídico';
 let financial:ReturnType<typeof getAdministrativeRefund>|undefined;
 try{if(task.category&&(a||d||g))financial=getAdministrativeRefund(task)}catch{/* Origem não confirmada. */}
 const distratoWithoutRefund=!isAgreement&&typeof d?.totalToReceive==='number'&&Number.isFinite(d.totalToReceive)&&d.totalToReceive<=0;
 const refundKnown=distratoWithoutRefund|| (isAgreement?known(g?.netAmountToReceive):Boolean(financial&&(known(a?.refundBaseAmount)||known(a?.provisionedRefundAmount)||known(a?.provisionedAmount)||known(d?.totalToReceive)||known(financial.importedFinancials?.provisioned))));
 const refund=distratoWithoutRefund?0:refundKnown?cents(isAgreement?g?.netAmountToReceive:financial?.finalAmount):0;
 const entries=(task.paymentEntries||[]).filter(p=>p.status!=='cancelado'&&p.amountCents>0);
 const iptu=Math.max(cents(d?.outstandingIptuAmount),cents(a?.iptuPendingAmount),cents(a?.iptuPaymentAmount),cents(g?.iptuWithheldAmount),cents(g?.iptuPaymentAmount),cents(financial?.allocationRows[0]?.amount));
 const costs=Math.max(cents(d?.outstandingSaleCostsAmount),cents(financial?.allocationRows[1]?.amount),cents(financial?.importedFinancials?.costs));
 const waste=Math.max(cents(a?.wasteFeeAnnualAmount),cents(a?.wasteFeeProportionalAmount));
 const fees=cents(g?.lawyerFeesAmount);
 const fiscalItems=[...(a?.iptuRevenueItems||[]),...(a?.costRevenueItems||[]),...(a?.additionalRevenues||[])].filter(i=>cents(i.amount)>0);
 const labels=unique([...(iptu>0||a?.hasIptuPayment||g?.hasIptuPayment||clean(a?.iptuYearsDescription)?['IPTU']:[]),...(waste>0||clean(a?.wasteFeeYearsDescription)?['LIXO']:[]),...(fees>0?['HONORÁRIOS']:[]),...fiscalItems.flatMap(i=>fiscalNames(clean(i.description))),...entries.flatMap(p=>fiscalNames(p.purpose))]);
 const identifiedFiscalItems=fiscalItems.filter(i=>fiscalNames(clean(i.description)).length>0);
 const otherItems=fiscalItems.filter(i=>!fiscalNames(clean(i.description)).length);
 const explicitNoIptu=!isAgreement&&a?.hasIptuPayment===false;
 const noPendingTaxes=explicitNoIptu&&iptu===0&&waste===0&&!identifiedFiscalItems.some(i=>fiscalNames(clean(i.description)).some(n=>n!=='HONORÁRIOS'))&&!entries.some(p=>p.sourceId==='iptu'||fiscalNames(p.purpose).some(n=>n!=='HONORÁRIOS'));
 const taxKnown=isAgreement?Boolean(g&&known(g.iptuWithheldAmount)&&g.hasIptuPayment===false):Boolean(known(d?.outstandingIptuAmount)||known(a?.iptuPendingAmount)||a?.hasIptuPayment===false);
 const costsKnown=Boolean(known(d?.outstandingSaleCostsAmount)||known(financial?.importedFinancials?.costs)||a?.costRevenueItems!==undefined||(a?.hasIptuPayment===false&&known(a?.iptuPendingAmount))||isAgreement&&g);
 let sources:ReturnType<typeof processPaymentSources>=[];
 try{if(task.category&&(a||d||g))sources=processPaymentSources(task as ProcessTask)}catch{/* Preservar referências explícitas. */}
 const schedule:Schedule[]=[];
 const add=(kind:string,dayValue:string,numberValue:string,paid=false)=>{const row={kind:clean(kind)||'PAGAMENTO',day:date(dayValue),number:validPaymentReference(numberValue)?clean(numberValue):'',paid};if(!schedule.some(x=>x.kind===row.kind&&x.day===row.day&&x.number===row.number&&x.paid===row.paid))schedule.push(row)};
 const label=(purpose:string,sourceId?:string)=>sourceId==='iptu'?(labels.filter(x=>x!=='HONORÁRIOS').join(', ')||'IPTU'):sourceId==='costs'?(unique([...identifiedFiscalItems.flatMap(i=>fiscalNames(clean(i.description))),...otherItems.map(i=>clean(i.description))]).join(', ')||'CUSTAS'):sourceId?.startsWith('refund:')||sourceId?.startsWith('applicant:')?'RESTITUIÇÃO AO TITULAR':clean(purpose);
 for(const p of entries){const paid=p.status==='pago'&&validPaymentDay(p.paidDate)&&validPaymentReference(p.processNumber)&&Boolean(clean(p.proof));add(label(p.purpose,p.sourceId),paid?p.paidDate:p.plannedDate,p.processNumber,paid)}
 for(const s of sources){if((task.paymentEntries||[]).some(p=>p.sourceId===s.id))continue;add(label(s.purpose,s.id),s.dueDate,s.processNumber)}
 const allocations=resolvePaymentAllocations(task);
 const groups=[['iptu',iptu>0],['costs',costs>0],['provisioned',refund>0]] as const;
 for(const [key,positive] of groups){
  if(!positive)continue;
  const matches=(id:string|undefined)=>key==='provisioned'?Boolean(id?.startsWith('refund:')||id?.startsWith('applicant:')):id===key;
  if((task.paymentEntries||[]).some(p=>matches(p.sourceId))||sources.some(s=>matches(s.id)))continue;
  const p=allocations[key];add(label(key==='provisioned'?'RESTITUIÇÃO AO TITULAR':key,key==='provisioned'?'refund:1':key),p?.paymentDate||'',p?.paymentProcessNumber||'');
 }
 const needsPayment=refund>0||iptu>0||costs>0||waste>0||fees>0||fiscalItems.length>0||entries.length>0||sources.length>0;
 const lines=[refundKnown?(refund>0?'VALOR A RECEBER: '+formatBRL(refund/100):'TITULAR NÃO POSSUI VALORES A RECEBER'):'VALOR A RECEBER: NÃO CONFIRMADO'];
 if(noPendingTaxes)lines.push('NÃO HÁ TRIBUTOS PENDENTES');
 if(noPendingTaxes&&labels.includes('HONORÁRIOS'))lines.push('DEMAIS ENCARGOS: HONORÁRIOS');
 else if(!noPendingTaxes&&labels.length)lines.push('TRIBUTOS E DEMAIS ENCARGOS: '+labels.join(', '));
 else if(!noPendingTaxes&&taxKnown&&costsKnown&&!needsPayment)lines.push('NÃO HÁ TRIBUTOS PENDENTES');
 else if(!noPendingTaxes&&(!taxKnown||!costsKnown))lines.push('SITUAÇÃO DOS TRIBUTOS: NÃO CONFIRMADA');
 if(costs>0&&!identifiedFiscalItems.length)lines.push('CUSTAS: '+formatBRL(costs/100));
 const work=clean(task.enterprise)||clean(Object.entries(task.customFields||{}).find(([k])=>norm(k.trim())==='OBRA')?.[1]);
 // Agrupar somente data e processo iguais, mantendo finalidades distintas.
 const grouped=new Map<string,{day:string;number:string;paid:boolean;kinds:string[]}>();
 for(const s of schedule){const k=JSON.stringify([s.day,s.number,s.paid]);const previous=grouped.get(k);if(previous)previous.kinds=unique([...previous.kinds,s.kind]);else grouped.set(k,{...s,kinds:[s.kind]});}
 for(const s of grouped.values()){
  lines.push(s.kinds.join(', ')+' — '+(s.paid?'DATA DO PAGAMENTO: ':'PREVISÃO DE PAGAMENTO PARA ')+(s.day||'NÃO INFORMADA'));
  lines.push("PROC'S DE PGTO "+(s.number||'NÃO INFORMADOS')+(work?' - '+work:' - OBRA NÃO INFORMADA'));
 }
 if(needsPayment&&!schedule.length){lines.push('PREVISÃO DE PAGAMENTO: NÃO INFORMADA',"PROC'S DE PGTO NÃO INFORMADOS"+(work?' - '+work:''));}
 const identity=clean(task.taskName)?taskNameWithSale(task as ProcessTask):standardTaskName(task as ProcessTask);
 lines.push(identity||clean(task.processNumber)||clean(task.id)||'IDENTIFICAÇÃO DA TAREFA NÃO INFORMADA');
 lines.push('',needsPayment?'PROCESSO ENCAMINHADO PARA PAGAMENTO':refundKnown&&taxKnown&&(costsKnown||noPendingTaxes)?'PROCESSO ENCAMINHADO PARA ARQUIVO':'ENCAMINHAMENTO AO ARQUIVO — DADOS FINANCEIROS A CONFERIR');
 return lines.join('\n').toLocaleUpperCase('pt-BR');
}
