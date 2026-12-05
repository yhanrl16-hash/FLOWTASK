import type {ProcessTask,Stage} from '../types';
import {afterApproval} from './postApprovalRequirements';
import {getAdministrativeRefund} from './refundDeductions';
import {isTaskCanceled} from './sla';
import {confirmedArchiveDelivery} from './myPendingTasks';
import {processPaymentSources,paymentSourceRegistration} from './processPaymentSources';
import {hasRegisteredPaymentData} from './paymentEntries';

const cents=(n:unknown)=>typeof n==='number'&&Number.isFinite(n)?Math.max(0,Math.round(n*100)):0;
/** Reutiliza obrigações oficiais e registros detalhados; não soma espelhos
 * de um pagamento vinculado novamente. Registro não equivale a quitação. */
export function financeDispatchPaymentState(task:ProcessTask):{amountCents:number;complete:boolean}{
 try{
  const sources=processPaymentSources(task);
  const entries=task.paymentEntries||[];
  const active=entries.filter(row=>row.status!=='cancelado');
  const ids=new Set(sources.map(row=>row.id));
  const standalone=active.filter(row=>!row.sourceId);
  const distinct=standalone.filter((row,i)=>standalone.findIndex(other=>other.id===row.id)===i);
  const amountCents=sources.reduce((sum,row)=>sum+row.amountCents,0)+distinct.reduce((sum,row)=>sum+(Number.isSafeInteger(row.amountCents)&&row.amountCents>0?row.amountCents:0),0);
  const official=getAdministrativeRefund(task);
  const expected=task.category==='Acordo Jurídico'
   ?cents(task.agreementData?.netAmountToReceive)+cents(task.agreementData?.lawyerFeesAmount)+cents(task.agreementData?.iptuPaymentAmount)
   :official.allocationRows.reduce((sum,row)=>sum+cents(row.amount),0);
  const covered=sources.reduce((sum,row)=>sum+row.amountCents,0);
  // Não liberar obrigação sem fonte ou vínculo válido. Registros avulsos
  // podem representar obrigações próprias, mas não substituir parcelas ausentes.
  const complete=amountCents>0&&covered>=expected&&
   sources.every(row=>paymentSourceRegistration(row,entries).done)&&
   active.every(row=>hasRegisteredPaymentData(row)&&(!row.sourceId||ids.has(row.sourceId)));
  return {amountCents,complete};
 }catch{return {amountCents:0,complete:false};}
}
export function financeDispatchAmount(task:ProcessTask):number{return financeDispatchPaymentState(task).amountCents/100;}
export const financeRemittances=(task:ProcessTask)=>(task.remittances||[]).filter(row=>row.destination==='Depto Financeiro'||row.destination==='Arquivo & Financeiro');
function financeDispatchReady(task:ProcessTask,stages:Stage[],archiveDeliveryInSameTransaction=false):boolean{
 return !isTaskCanceled(task.currentStageId,stages)&&! /^(?:processo )?cancelad[oa]s?$/i.test(stages.find(s=>s.id===task.currentStageId)?.name.trim()||'')&&afterApproval(task,stages)&&
  (archiveDeliveryInSameTransaction||Boolean(confirmedArchiveDelivery(task)))&&financeDispatchPaymentState(task).complete;
}
export function financeDispatchEligible(task:ProcessTask,stages:Stage[]):boolean{return financeDispatchReady(task,stages);}
export function financeDispatchBuckets(tasks:readonly ProcessTask[],stages:Stage[]){
 const pending:ProcessTask[]=[],sent:ProcessTask[]=[];
 const seen=new Set<string>();
 for(const task of tasks){
  if(!task.id||seen.has(task.id))continue;
  seen.add(task.id);
  // Histórico de remessa já registrada não pode ser apagado por alteração posterior.
  if(financeRemittances(task).length)sent.push(task);
  else if(financeDispatchEligible(task,stages))pending.push(task);
 }
 return {pending,sent};
}
export function assertFinanceDispatch(task:ProcessTask,stages:Stage[],batchId:string,archiveDeliveryInSameTransaction=false){
 if(financeRemittances(task).some(row=>row.batchId===batchId))return;
 if((task.remittances||[]).some(row=>row.batchId===batchId))throw Error('Protocolo já utilizado para outro destino.');
 if(financeRemittances(task).length)throw Error('Processo já encaminhado ao Financeiro. Consulte a remessa existente.');
 if(!financeDispatchReady(task,stages,archiveDeliveryInSameTransaction))throw Error('Financeiro: exige aprovação, entrega confirmada ao Arquivo e valor a pagar superior a R$ 0,00, com número e data válidos em todas as parcelas.');
 if(!task.processNumber?.trim())throw Error('Financeiro: informe o número do processo cadastrado.');
}
