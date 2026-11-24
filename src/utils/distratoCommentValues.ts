import {canonicalDistratoAllocation} from './canonicalDistratoAllocation';
import {calculateDistratoTotals} from './processCalculations';
import type {ProcessTask} from '../types';

/** Valores fechados na Tela de Distrato. Nunca completar campos ausentes com zero.
 * Só usa a tela como fonte quando o saldo confere com o cálculo vigente,
 * evitando reutilizar uma simulação anterior à edição dos débitos.
 */
export function confirmedDistratoCommentValues(task:Pick<ProcessTask,'category'> & {distratoData?:Partial<NonNullable<ProcessTask['distratoData']>>}):
 {iptu:number;costs:number;provisioned:number}|undefined {
 const canonical=canonicalDistratoAllocation(task);
 if(canonical)return {iptu:canonical.iptu,costs:canonical.costs,provisioned:canonical.provisioned};
 const d=task.distratoData;
 if(!d||task.category!=='Distrato Unilateral')return undefined;
 const values=[d.outstandingIptuAmount,d.outstandingSaleCostsAmount,d.totalToReceive];
 if(!values.every(v=>typeof v==='number'&&Number.isFinite(v)&&v>=0))return undefined;
 // A Tela de Distrato arredonda a retenção ao centavo antes de mostrar o
 // saldo: reproduzir a mesma composição visível, sem perda de R$ 0,01.
 const totals=calculateDistratoTotals(d);
 const cents=(v:number)=>Math.round(v*100);
 const netCents=cents(totals.totalPaidAmount)-cents(totals.calculatedRetentionAmount)
  -cents(d.outstandingIptuAmount!)-cents(d.outstandingSaleCostsAmount!);
 if(netCents!==cents(d.totalToReceive!))return undefined;
 return {iptu:d.outstandingIptuAmount!,costs:d.outstandingSaleCostsAmount!,provisioned:d.totalToReceive!};
}
