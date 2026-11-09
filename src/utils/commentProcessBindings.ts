import type {ProcessTask} from '../types';
import {buildFinancialSummary} from './financialSummary';
import {resolvePaymentAllocations} from './paymentAllocations';
import {integerExtenso} from './commentInstallments';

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
  ?['R$ '+brl(amount),date?'Data '+dateBR(date):'',reference?'Processo '+reference:''].filter(Boolean).join(' · ')
  :'';

/** Complementa tokens sem introduzir dados paralelos ou valores estimados. */
export function enrichProcessCommentFields(task:ProcessTask,base:Record<string,string>):Record<string,string>{
 const admin=task.adminCancellationData,agreement=task.agreementData;
 const allocations=resolvePaymentAllocations(task);
 const summary=buildFinancialSummary(task);
 const iptu=allocations.iptu;
 const provisioned=allocations.provisioned;
 const bookedIptu=iptu?.amount??((iptu?.paymentDate||iptu?.paymentProcessNumber)
  ?summary.allocationRows.find(row=>row.number===1)?.amount:undefined);
 const bookedProvisioned=provisioned?.amount??((provisioned?.paymentDate||provisioned?.paymentProcessNumber)
  ?summary.provisioned:undefined);
 const city=findProcessCommentValue(task,'MUNICÍPIO/UF','MUNICIPIO UF','CIDADE/UF','MUNICÍPIO DA OBRA','CIDADE DA OBRA','MUNICÍPIO','CIDADE');
 const uf=findProcessCommentValue(task,'UF','ESTADO','SIGLA UF');
 const municipality=city&&uf&&!city.toUpperCase().endsWith('/'+uf.toUpperCase())?city+'/'+uf:city;
 const expenseYears=years([...(admin?.iptuRevenueItems||[]),...(admin?.costRevenueItems||[])]);
 const realCount=task.installmentMaintenance?.count||agreement?.applicantInstallments?.length||admin?.refundInstallmentsCount||agreement?.installmentsCount||0;
 const result:Record<string,string>={...base};
 const fill=(key:string,value:string|undefined)=>{if(!result[key]?.trim()&&value?.trim())result[key]=value.trim();};
 fill('ANO/PERÍODO',expenseYears||findProcessCommentValue(task,'ANO/PERÍODO','EXERCÍCIO IPTU','ANO IPTU'));
 fill('MUNICÍPIO/UF',municipality);
 fill('PARCELAS DESTINADAS AO IPTU/TAXAS',allocation(bookedIptu,iptu?.paymentDate,iptu?.paymentProcessNumber));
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
 fill('DESCRIÇÃO DAS PARCELAS',findProcessCommentValue(task,'DESCRIÇÃO DAS PARCELAS','CRONOGRAMA DE PAGAMENTO'));
 if(realCount>0&&(!result['QUANTIDADE']||result['QUANTIDADE']==='0')){
  result['QUANTIDADE']=String(realCount);
  fill('QUANTIDADE POR EXTENSO',integerExtenso(realCount).toUpperCase());
 }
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
