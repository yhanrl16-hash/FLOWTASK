import {calculateDistratoTotals} from './processCalculations';
import type {ProcessTask} from '../types';

/** Valores fechados na Tela de Distrato. Nunca completar campos ausentes com zero.
 * Só usa a tela como fonte quando o saldo confere com o cálculo vigente,
 * evitando reutilizar uma simulação anterior à edição dos débitos.
 */
export function confirmedDistratoCommentValues(task:ProcessTask):
 {iptu:number;costs:number;provisioned:number}|undefined {
 const d=task.distratoData;
 if(!d||task.category!=='Distrato Unilateral')return undefined;
 const values=[d.outstandingIptuAmount,d.outstandingSaleCostsAmount,d.totalToReceive];
 if(!values.every(v=>typeof v==='number'&&Number.isFinite(v)&&v>=0))return undefined;
 const expected=calculateDistratoTotals(d);
 const cents=(v:number)=>Math.round(v*100);
 if(cents(expected.totalToReceive)!==cents(d.totalToReceive!))return undefined;
 return {iptu:d.outstandingIptuAmount!,costs:d.outstandingSaleCostsAmount!,provisioned:d.totalToReceive!};
}
