import type {ProcessTask,Stage} from '../types';
import {resolvePaymentAllocations} from './paymentAllocations';
import {formatBRL} from './processCalculations';
import {isPaymentSchedulingStage} from './paymentStageHandoff';
const clean=(v:unknown)=>typeof v==='string'?v.trim():'';
const date=(v:string|undefined)=>v&&/^\d{4}-\d{2}-\d{2}$/.test(v)?v.split('-').reverse().join('/'):clean(v);
const amount=(v:number|undefined)=>typeof v==='number'&&Number.isFinite(v)?formatBRL(v):'';
const normalized=(v:string)=>v.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();
export function savedPaymentContext(task:Partial<ProcessTask>):string{
 const rows:string[]=[];
 const add=(parts:string[])=>{const line=parts.filter(Boolean).join(' | ');if(line&&!rows.includes(line))rows.push(line);};
 const entries=(task.paymentEntries||[]).filter(r=>r.status!=='cancelado');
 for(const r of entries)add([r.purpose,'Parcela '+r.parcel,amount(r.amountCents/100),r.plannedDate?'Previsto: '+date(r.plannedDate):'',r.processNumber?'Proc. '+r.processNumber:'',r.status==='pago'?'Pago conforme registro'+(r.paidDate?' em '+date(r.paidDate):''):'Programado',clean(r.notes)?'Observações: '+clean(r.notes):'']);
 for(const r of task.maintenancePayments||[])if(r.status!=='cancelado'&&(r.processNumber||r.plannedDate)&&!entries.some(e=>e.processNumber===r.processNumber&&e.amountCents===r.amountCents&&e.plannedDate===r.plannedDate))add(['Manutenção — parcela '+r.number,amount(r.amountCents/100),r.plannedDate?'Previsto: '+date(r.plannedDate):'',r.processNumber?'Proc. '+r.processNumber:'',r.status==='pago'?'Pago conforme registro'+(r.paidDate?' em '+date(r.paidDate):''):r.status]);
 const allocations=resolvePaymentAllocations(task);
 for(const [key,label] of [['iptu','IPTU'],['costs','Custas'],['provisioned','Provisionado']] as const){
  const r=allocations[key];if(r&&(r.paymentDate||r.paymentProcessNumber)&&!entries.some(e=>e.processNumber===r.paymentProcessNumber&&e.plannedDate===r.paymentDate))add([label,amount(r.amount),r.paymentDate?'Previsto: '+date(r.paymentDate):'',r.paymentProcessNumber?'Proc. '+r.paymentProcessNumber:'']);
 }
 if(task.payment)add(['Liquidação registrada',amount(task.payment.amount),task.payment.status==='pago'?'Pago conforme registro':'Situação: '+task.payment.status]);
 return rows.length?'PAGAMENTOS REGISTRADOS:\n'+rows.map(r=>'- '+r).join('\n'):'NENHUM DADO DE PAGAMENTO REGISTRADO — conferir na aba Pagamento.';
}
export function activePendingContext(task:Partial<ProcessTask>):string{
 const rows=(task.pendings||[]).filter(r=>(r.status==='pendente'||r.status==='em_andamento')&&clean(r.description));
 return rows.length?'PENDÊNCIAS EM ABERTO:\n'+rows.map((r,i)=>(i+1)+'. '+clean(r.description)+(clean(r.notes)?' — '+clean(r.notes):'')).join('\n'):'';
}
export function stageRecordedContext(stage:Pick<Stage,'name'>&Partial<Stage>,task:Partial<ProcessTask>):string{
 const name=normalized(stage.name), lines:string[]=[];
 const pending=activePendingContext(task);
 if(pending)lines.push(pending);
 if(isPaymentSchedulingStage(stage as Stage)||/pagamento|tesouraria|financeiro|liquidac|arquivo/.test(name))lines.push(savedPaymentContext(task));
 if(/aprov|assinatur|correc|reprov|cancel|arquivo|conclu|finaliz/.test(name)){
  const a=task.approvals?.[0];if(a)lines.push('ÚLTIMA DECISÃO REGISTRADA: '+a.decision+(clean(a.justification)?' — '+clean(a.justification):''));
 }
 if(/confer|revis|document|aprov|assinatur/.test(name)&&task.documents?.length)lines.push('DOCUMENTOS CADASTRADOS: '+task.documents.length+' (não equivale a conferência).');
 if(/aprov|assinatur|financeiro|pagamento|arquivo/.test(name)&&task.approvalForwardedAt)lines.push('ENCAMINHAMENTO PARA APROVAÇÃO REGISTRADO: '+task.approvalForwardedAt);
 return lines.join('\n\n');
}
