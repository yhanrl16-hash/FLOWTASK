import type {ProcessTask} from '../types';
import {buildFinancialSummary} from './financialSummary';
import type {CommentOrigin} from './commentProcessBindings';

export type AmountOrigin=CommentOrigin|'maintenance';
export type AmountDestination={tab:AmountOrigin;label:string};

/** Descobre a fonte de um valor apresentado no comentário, sem novos cálculos.
 * Se o mesmo montante existir em várias células, o contexto textual decide.
 */
export function financialAmountOrigin(task:ProcessTask,amount:number,precedingText=''):AmountDestination{
 const hint=precedingText.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toUpperCase().slice(-110);
 const summary=buildFinancialSummary(task);
 const close=(a:number|undefined,b:number)=>a!==undefined&&Math.round(a*100)===Math.round(b*100);
 if(/IPTU|LIXO|TAXA|CUSTA|CARTORIO|VISTORIA|IMPOSTO/.test(hint))
  return {tab:'admin',label:'Cancelamento ADM — impostos e custas'};
 if(/RETENCAO|RETIDO|PERCENTUAL|DESCONTO CONTRATUAL/.test(hint))
  return {tab:'distrato',label:'Distrato — retenção contratual'};
 if(/PARC(?:ELA)?\.?\s*\d|PARCELA[S]?|CRONOGRAMA|VENCIMENTO/.test(hint))
  return {tab:'maintenance',label:'Manutenção de parcelas — valores do cronograma'};
 if(/VALOR PAGO|PRINCIPAL|JUROS|CORRECAO MONETARIA|TOTAL PAGO/.test(hint))
  return {tab:'distrato',label:'Distrato — composição do pagamento'};
 if(close(summary.provisioned,amount))
  return {tab:'admin',label:'Cancelamento ADM — provisionado final'};
 if(close(summary.retained,amount))
  return {tab:'distrato',label:'Distrato — retenção contratual'};
 if(close(summary.totalPaid,amount))
  return {tab:'distrato',label:'Distrato — total pago'};
 const iptu=summary.allocationRows.find(row=>row.number===1)?.amount;
 const costs=summary.allocationRows.find(row=>row.number===2)?.amount;
 if(close(iptu,amount)||close(costs,amount))
  return {tab:'admin',label:'Cancelamento ADM — IPTU e custas'};
 if(close(task.distratoData?.totalToReceive,amount))
  return {tab:'distrato',label:'Distrato — restituição contratual'};
 if(task.installmentMaintenance?.rows.some(row=>close(row.amountCents/100,amount)))
  return {tab:'maintenance',label:'Manutenção de parcelas'};
 return {tab:task.category==='Acordo Jurídico'?'acordo':'admin',
  label:task.category==='Acordo Jurídico'?'Acordo jurídico — valores':'Cancelamento ADM — demonstrativo financeiro'};
}

export const currencyMatch=/R\$\s*-?\s*(?:\d{1,3}(?:\.\d{3})+|\d+),\d{2}/g;
export function parseBrazilianCurrency(text:string):number{
 const value=text.replace(/R\$\s*/,'').replace(/\./g,'').replace(',','.').replace(/\s/g,'');
 return Number(value);
}
