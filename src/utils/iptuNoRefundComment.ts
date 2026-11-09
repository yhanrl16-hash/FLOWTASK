import type {ProcessTask} from '../types';
import {getAdministrativeRefund} from './refundDeductions';

/** Exibe a afirmação somente quando há saldo calculável e não positivo.
 * Para registros sem base financeira não presume que o titular não tenha valores. */
export function titularSemValoresAReceber(task?:ProcessTask):boolean{
 if(!task)return false;
 const hasFinancialData=task.category==='Acordo Jurídico'
  ?typeof task.agreementData?.netAmountToReceive==='number'||typeof task.adminCancellationData?.refundBaseAmount==='number'
  :typeof task.adminCancellationData?.refundBaseAmount==='number'||
   typeof task.distratoData?.totalToReceive==='number'||
   typeof task.adminCancellationData?.provisionedAmount==='number'||
   typeof task.adminCancellationData?.importedFinancials?.provisioned==='number';
 if(!hasFinancialData)return false;
 const amount=getAdministrativeRefund(task).finalAmount;
 return Number.isFinite(amount)&&Math.round(amount*100)<=0;
}
