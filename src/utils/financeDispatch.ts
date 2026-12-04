import type {ProcessTask,Stage} from '../types';
import {afterApproval} from './postApprovalRequirements';
import {getAdministrativeRefund} from './refundDeductions';
import {isTaskCanceled} from './sla';

export function financeDispatchAmount(task:ProcessTask):number {
 try {
  const amount=getAdministrativeRefund(task).finalAmount;
  return Number.isFinite(amount)?Math.max(0,Math.round(amount*100))/100:0;
 } catch {return 0;}
}
export const financeRemittances=(task:ProcessTask)=>(task.remittances||[]).filter(row=>row.destination==='Depto Financeiro'||row.destination==='Arquivo & Financeiro');
export function financeDispatchEligible(task:ProcessTask,stages:Stage[]):boolean {
 return !isTaskCanceled(task.currentStageId,stages)&&! /^(?:processo )?cancelad[oa]s?$/i.test(stages.find(s=>s.id===task.currentStageId)?.name.trim()||'')&&afterApproval(task,stages)&&financeDispatchAmount(task)>0;
}
export function financeDispatchBuckets(tasks:readonly ProcessTask[],stages:Stage[]){
 const pending:ProcessTask[]=[],sent:ProcessTask[]=[];
 const seen=new Set<string>();
 for(const task of tasks){
  if(!task.id||seen.has(task.id))continue;
  seen.add(task.id);
  if(financeRemittances(task).length)sent.push(task);
  else if(financeDispatchEligible(task,stages))pending.push(task);
 }
 return {pending,sent};
}
export function assertFinanceDispatch(task:ProcessTask,stages:Stage[],batchId:string){
 if(financeRemittances(task).some(row=>row.batchId===batchId))return;
 if((task.remittances||[]).some(row=>row.batchId===batchId))throw Error('Protocolo já utilizado para outro destino.');
 if(!financeDispatchEligible(task,stages))throw Error('Financeiro: somente processos aprovados com valor a restituir superior a R$ 0,00.');
 if(!task.processNumber?.trim())throw Error('Financeiro: informe o número do processo cadastrado.');
 if(financeRemittances(task).length)throw Error('Processo já encaminhado ao Financeiro. Consulte a remessa existente.');
}
