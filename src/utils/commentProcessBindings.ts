import type {ProcessTask} from '../types';
import {buildFinancialSummary} from './financialSummary';
import {confirmedDistratoCommentValues} from './distratoCommentValues';
import {resolveMaintenanceFinancialAllocation} from './maintenanceAdminSynchronization';
import {resolvePaymentAllocations} from './paymentAllocations';
import {integerExtenso} from './commentInstallments';
import {simulateInstallmentMaintenance} from './installmentMaintenance';

const normalize=(value:string)=>value.normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/[^a-zA-Z0-9]/g,'').toUpperCase();
const dateBR=(value:string)=>{const m=/^(\d{4})-(\d{2})-(\d{2})/.exec(value);return m?m[3]+'/'+m[2]+'/'+m[1]:value;};
const brl=(value:number)=>value.toLocaleString('pt-BR',{minimumFractionDigits:2,maximumFractionDigits:2});
/** Consulta APENAS o processo e os rótulos de campos personalizados nele gravados. */
export function findProcessCommentValue(task:ProcessTask,...aliases:string[]):string{
 const allowed=new Set(aliases.map(normalize));
 for(const [key,value] of Object.entries(task.customFields||{})){
  const label=task.customFieldLabels?.[key]||'';
  if((allowed.has(normalize(key))||allowed.has(normalize(label)))&&typeof value==='string'&&value.trim())return value.trim();
 }
 return '';
}
const years=(rows:Array<{year?:number;amount:number}>):string=>{
 const filled=[...new Set(rows.filter(r=>Number.isInteger(r.year)&&r.amount>0).map(r=>r.year!))].sort((a,b)=>a-b);
 return filled.length>1?filled[0]+' A '+filled.at(-1):filled.length?String(filled[0]):'';
};
const allocation=(amount:number|undefined,date?:string,reference?:string):string=>
 typeof amount==='number'&&Number.isFinite(amount)&&amount>0
  ?['R$ '+brl(amount),date?'Data '+dateBR(date):'',reference?'Processo '+reference.trim():''].filter(Boolean).join(' · ')
  :'';
const asCents=(value:number)=>Math.round(value*100);
const validMoney=(value:unknown):value is number=>typeof value==='number'&&Number.isFinite(value)&&value>=0;
const relevantSummary=(task:ProcessTask):boolean=>task.category==='Acordo Jurídico'
 ?task.agreementData?.netAmountToReceive!==undefined
 :task.adminCancellationData?.refundBaseAmount!==undefined||
  task.adminCancellationData?.provisionedAmount!==undefined||
  task.adminCancellationData?.provisionedRefundAmount!==undefined||
  task.distratoData?.totalToReceive!==undefined;
/** A mesma origem financeira utilizada pelo resumo. Nunca dar prioridade a um
 * valor de pagamento isolado que contradiga o saldo do processo.
 */
export function canonicalCommentRefund(task:ProcessTask):number|undefined{
 const linked=resolveMaintenanceFinancialAllocation(task);
 // A Manutenção confirmada controla o planejamento do saldo; a Tela de
 // Distrato preserva o histórico contratual, sem substituir esse plano.
 if(linked)return linked.refundCents/100;
 const verified=confirmedDistratoCommentValues(task);
 if(verified)return verified.provisioned;
 if(relevantSummary(task)){
  const amount=buildFinancialSummary(task).provisioned;
  return validMoney(amount)?amount:undefined;
 }
 return validMoney(task.payment?.amount)?task.payment.amount:undefined;
}
export type CommentSchedule={count:number;description:string;hasDueDates:boolean;source:'maintenance'|'agreement'|'administrative'|'none';warning?:string;allocationBreakdown?:boolean;totalCents?:number};
/** Only a schedule whose exact cents match the financial allocation (IPTU + costs
 * + net refund) can be described as a gross distribution. Never deduct charges
 * again from a schedule that already represents the net refund.
 */
function allocationBreakdown(task:ProcessTask,totalCents:number):boolean{
 const summary=buildFinancialSummary(task);
 const rows=summary.allocationRows;
 if(rows.length!==3||!rows.every(row=>validMoney(row.amount)))return false;
 const charges=asCents(rows[0].amount)+asCents(rows[1].amount);
 return charges>0&&totalCents===charges+asCents(rows[2].amount);
}
export function commentScheduledTotal(task:ProcessTask):number|undefined{
 const schedule=deriveProcessCommentSchedule(task);
 return schedule.allocationBreakdown&&schedule.totalCents!==undefined?schedule.totalCents/100:undefined;
}
/** Parcela salva no processo prevalece somente se fecha com o resumo.
 * Não inventa vencimentos para a manutenção que salva apenas valor e quantidade.
 */
export function deriveProcessCommentSchedule(task:ProcessTask):CommentSchedule{
 const expected=canonicalCommentRefund(task);
 const saved=task.installmentMaintenance;
 if(saved&&Number.isInteger(saved.count)&&saved.count>0&&
    Array.isArray(saved.rows)&&(saved.rows.length===saved.count||saved.rows.length===0)&&validMoney(saved.totalAmount)){
  const rows=(saved.rows.length?saved.rows:simulateInstallmentMaintenance(saved.totalAmount,saved.count,saved.fixedCents||{}).rows)
   .slice().sort((a,b)=>a.number-b.number);
  const valid=rows.every((row,i)=>row.number===i+1&&Number.isSafeInteger(row.amountCents)&&row.amountCents>=0);
  const total=rows.reduce((sum,row)=>sum+row.amountCents,0);
  if(valid&&total===asCents(saved.totalAmount)){
   if(expected!==undefined&&total!==asCents(expected)&&!allocationBreakdown(task,total)){
    return {count:0,description:'',hasDueDates:false,source:'none',
      warning:'Manutenção de parcelas salva: R$ '+brl(saved.totalAmount)+'; valor a restituir no Resumo: R$ '+brl(expected)+'. Revise a manutenção antes de utilizar esse cronograma no comentário.'};
   }
   return {count:rows.length,description:rows.map(row=>
    'PARC. '+String(row.number).padStart(2,'0')+' DE R$ '+brl(row.amountCents/100)).join('; '),
    hasDueDates:false,source:'maintenance',allocationBreakdown:allocationBreakdown(task,total),totalCents:total};
  }
  return {count:0,description:'',hasDueDates:false,source:'none',
   warning:'As parcelas salvas não conferem com o valor a restituir no Resumo. Revise a soma dos valores e o total antes de gerar o comentário.'};
 }
 const agreement=task.agreementData?.applicantInstallments;
 if(agreement?.length){
  return {count:agreement.length,
   description:agreement.map(item=>'PARC. '+String(item.number).padStart(2,'0')+
    (item.dueDate?' · VENC. '+dateBR(item.dueDate):'')+' DE R$ '+brl(item.amount)).join('; '),
   hasDueDates:agreement.every(item=>Boolean(item.dueDate)),source:'agreement'};
 }
 const admin=task.adminCancellationData;
 const count=admin?.refundInstallmentsCount||task.agreementData?.installmentsCount||0;
 if(Number.isSafeInteger(count)&&count>0){
  // O cadastro administrativo registra apenas o primeiro vencimento;
  // nunca fabricar as datas das parcelas seguintes.
  const unit=admin?.refundInstallmentAmount;
  const total=expected;
  const fits=validMoney(unit)&&total!==undefined&&asCents(unit*count)===asCents(total);
  const description=fits?Array.from({length:count},(_,i)=>
    'PARC. '+String(i+1).padStart(2,'0')+
    (i===0&&admin?.refundFirstDueDate?' · VENC. '+dateBR(admin.refundFirstDueDate):'')+
    ' DE R$ '+brl(unit)).join('; '):'';
  return {count,description,hasDueDates:count===1&&Boolean(admin?.refundFirstDueDate),source:'administrative'};
 }
 return {count:0,description:'',hasDueDates:false,source:'none'};
}
export function commentFinancialDiscrepancies(task:ProcessTask):string[]{
 const amount=canonicalCommentRefund(task);
 if(amount===undefined)return [];
 const issues:string[]=[];
 const schedule=deriveProcessCommentSchedule(task);
 if(schedule.warning)issues.push(schedule.warning);
 const paymentAmount=task.payment?.amount;
 if(validMoney(paymentAmount)&&asCents(paymentAmount)!==asCents(amount))
  issues.push('Pagamento registrado: R$ '+brl(paymentAmount)+'; restituição calculada no Resumo: R$ '+brl(amount)+'. O comentário utiliza o valor do Resumo.');
 const summary=buildFinancialSummary(task);
 const verified=resolveMaintenanceFinancialAllocation(task)?undefined:confirmedDistratoCommentValues(task);
 if(verified){
  const cents=(value:number)=>Math.round(value*100);
  const bookedIptu=summary.allocationRows.find(row=>row.number===1)?.amount??0;
  const bookedCosts=summary.allocationRows.find(row=>row.number===2)?.amount??0;
  if(cents(verified.iptu)!==cents(bookedIptu)||
     cents(verified.costs)!==cents(bookedCosts)||
     cents(verified.provisioned)!==cents(summary.provisioned)){
   issues.push('Divergência entre a Tela de Distrato e os lançamentos administrativos: o comentário apresenta os valores conferidos da Tela de Distrato, mas o resumo financeiro ainda precisa ser reconciliado antes do pagamento. Nenhum lançamento foi alterado.');
  }
 }
 const allocations=resolvePaymentAllocations(task);
 const pairs=[{name:'IPTU/taxas',recorded:allocations.iptu?.amount,calculated:summary.allocationRows.find(row=>row.number===1)?.amount},
  {name:'saldo do titular',recorded:allocations.provisioned?.amount,calculated:summary.provisioned}];
 for(const pair of pairs)if(validMoney(pair.recorded)&&validMoney(pair.calculated)&&asCents(pair.recorded)!==asCents(pair.calculated))
  issues.push('A alocação manual de '+pair.name+' ('+brl(pair.recorded)+') difere do Resumo ('+brl(pair.calculated)+'). O comentário usa o cálculo oficial.');
 return issues;
}
/** Complementa tokens sem introduzir dados paralelos ou valores estimados. */
export function enrichProcessCommentFields(task:ProcessTask,base:Record<string,string>):Record<string,string>{
 const admin=task.adminCancellationData;
 const allocations=resolvePaymentAllocations(task);
 const summary=buildFinancialSummary(task);
 const iptu=allocations.iptu,provisioned=allocations.provisioned;
 const summaryIptu=summary.allocationRows.find(row=>row.number===1)?.amount;
 const bookedIptu=validMoney(summaryIptu)&&summaryIptu>0?summaryIptu:
  (validMoney(iptu?.amount)?iptu.amount:undefined);
 const bookedProvisioned=canonicalCommentRefund(task);
 const schedule=deriveProcessCommentSchedule(task);
 const city=findProcessCommentValue(task,'MUNICÍPIO/UF','MUNICIPIO UF','CIDADE/UF','MUNICÍPIO DA OBRA','CIDADE DA OBRA','MUNICÍPIO','CIDADE');
 const uf=findProcessCommentValue(task,'UF','ESTADO','SIGLA UF');
 const municipality=city&&uf&&!city.toUpperCase().endsWith('/'+uf.toUpperCase())?city+'/'+uf:city;
 const expenseYears=years([...(admin?.iptuRevenueItems||[]),...(admin?.costRevenueItems||[])]);
 const result:Record<string,string>={...base};
 const fill=(key:string,value:string|undefined)=>{if(!result[key]?.trim()&&value?.trim())result[key]=value.trim();};
 fill('ANO/PERÍODO',expenseYears||findProcessCommentValue(task,'ANO/PERÍODO','EXERCÍCIO IPTU','ANO IPTU'));
 fill('MUNICÍPIO/UF',municipality);
 fill('PARCELAS DESTINADAS AO IPTU/TAXAS',allocation(bookedIptu,iptu?.paymentDate,iptu?.paymentProcessNumber));
 // A descrição "demais parcelas" só existe quando o cronograma bruto fecha
 // exatamente com IPTU + custas + saldo do titular. Se já é líquido, não
 // anunciar novamente o valor integral como uma segunda restituição.
 if(schedule.allocationBreakdown&&bookedProvisioned!==undefined&&bookedProvisioned>0)
  fill('PARCELAS DESTINADAS AO TITULAR',allocation(bookedProvisioned,provisioned?.paymentDate,provisioned?.paymentProcessNumber));
 fill('PARCELAS DESTINADAS À AMORTIZAÇÃO',findProcessCommentValue(task,'PARCELAS DESTINADAS À AMORTIZAÇÃO','VALOR AMORTIZAÇÃO'));
 fill('QUADRA DE DESTINO',findProcessCommentValue(task,'QUADRA DE DESTINO','QD DESTINO','QUADRA AMORTIZAÇÃO'));
 fill('LOTE DE DESTINO',findProcessCommentValue(task,'LOTE DE DESTINO','LT DESTINO','LOTE AMORTIZAÇÃO'));
 fill('LOTEAMENTO DE DESTINO',findProcessCommentValue(task,'LOTEAMENTO DE DESTINO','EMPREENDIMENTO DESTINO','OBRA DESTINO'));
 const judicialNumber=findProcessCommentValue(task,'NÚMERO DO PROCESSO JUDICIAL','PROCESSO JUDICIAL','Nº PROCESSO JUDICIAL');
 fill('NÚMERO DO PROCESSO JUDICIAL',judicialNumber);
 fill('NÚMERO DO PROCESSO',judicialNumber);
 fill('NOME DO BENEFICIÁRIO',findProcessCommentValue(task,'NOME DO BENEFICIÁRIO','BENEFICIÁRIO'));
 fill('CPF DO BENEFICIÁRIO',findProcessCommentValue(task,'CPF DO BENEFICIÁRIO','CNPJ BENEFICIÁRIO'));
 fill('NOME DO(S) BENEFICIÁRIO(S)',result['NOME DO BENEFICIÁRIO']);
 fill('CPF DO(S) BENEFICIÁRIO(S)',result['CPF DO BENEFICIÁRIO']);
 fill('DADOS BANCÁRIOS',findProcessCommentValue(task,'DADOS BANCÁRIOS','CONTA BANCÁRIA BENEFICIÁRIO'));
 // O valor e a quantidade só são derivados de um cronograma consistente.
 if(schedule.count>0){
  result['QUANTIDADE']=String(schedule.count);
  result['QUANTIDADE POR EXTENSO']=integerExtenso(schedule.count).toUpperCase();
 }
 if(schedule.description)result['DESCRIÇÃO DAS PARCELAS']=schedule.description;
 else if(schedule.warning){
  // Uma manutenção divergente não pode aproveitar quantidade antiga ou datas
  // que não fecham com o demonstrativo financeiro atual.
  result['QUANTIDADE']='';
  result['QUANTIDADE POR EXTENSO']='';
  result['DESCRIÇÃO DAS PARCELAS']='';
 }
 else fill('DESCRIÇÃO DAS PARCELAS',findProcessCommentValue(task,'DESCRIÇÃO DAS PARCELAS','CRONOGRAMA DE PAGAMENTO'));
 return result;
}

export type CommentOrigin='cliente'|'distrato'|'acordo'|'admin'|'pagamento';
export function commentFieldOrigin(key:string):CommentOrigin{
 const normalized=normalize(key);
 if(/QUADRA|LOTE|LOTEAMENTO|BENEFICIARIO|CPF|MUNICIPIO|CIDADE|DESTINO/.test(normalized))return 'cliente';
 if(/JUDICIAL|ACORDO|CONDENACAO/.test(normalized))return 'acordo';
 if(/IPTU|TAXAS|ANO|PERIODO|AMORTIZACAO/.test(normalized))return 'admin';
 if(/PARCELA|VENCIMENTO|PAGAMENTO|BANCO|DADOSBANCARIOS|QUANTIDADE/.test(normalized))return 'pagamento';
 if(/VALOR|RETENCAO/.test(normalized))return 'distrato';
 return 'cliente';
}
