import type { ProcessTask } from '../types';
import {buildFinancialSummary} from './financialSummary';
import {canonicalCommentRefund,commentScheduledTotal,deriveProcessCommentSchedule,enrichProcessCommentFields} from './commentProcessBindings';

/** Modelos genéricos conforme os históricos e roteiros dos distratos.
 * Nenhum nome, CPF, data, parcela ou valor de documentos de exemplo é fixado:
 * os termos entre colchetes são obtidos unicamente do processo atual. */
export const FINANCIAL_COMMENT_TEMPLATES: { id: string; title: string; template: string }[] = [
 {id:'1',title:'IPTU/TAXAS – EMPRESA',
  template:'PGTO DE PREFEITURA MUNICIPAL DE [MUNICÍPIO/UF] REF. IPTU/TAXAS ANO [ANO/PERÍODO] QUADRA [QUADRA] LOTE [LOTE] LOTEAMENTO [LOTEAMENTO].'},
 {id:'2',title:'HISTÓRICO CONTÁBIL – IPTU/TAXAS – EMPRESA',
  template:'IPTU/TAXAS ANO [ANO/PERÍODO] QUADRA [QUADRA] LOTE [LOTE] LOTEAMENTO [LOTEAMENTO].'},
 {id:'3',title:'HISTÓRICO CONTÁBIL – TODOS OS DISTRATOS',
  template:'DEVOLUÇÃO DE VENDA CANCELADA QUADRA [QUADRA] LOTE [LOTE] LOTEAMENTO [LOTEAMENTO].'},
 {id:'4',title:'RESTITUIÇÃO UNILATERAL COM IPTU/TAXAS',
  template:'PGTO DE [NOME DO TITULAR] REF. DISTRATO DE VENDA CANCELADA QUADRA [QUADRA] LOTE [LOTE] LOTEAMENTO [LOTEAMENTO] NO VALOR DE R$ [VALOR TOTAL] ([VALOR POR EXTENSO]) EM [QUANTIDADE] ([QUANTIDADE POR EXTENSO]) PARCELA(S), COM OS VENCIMENTOS: [DESCRIÇÃO DAS PARCELAS]. REF. IPTU/TAXAS ANO [ANO/PERÍODO]. PARCELAS DESTINADAS AO IPTU/TAXAS: [PARCELAS DESTINADAS AO IPTU/TAXAS]. SALDO DESTINADO AO TITULAR: [PARCELAS DESTINADAS AO TITULAR], A SER RESTITUÍDO APÓS SOLICITAÇÃO DO CLIENTE.'},
 {id:'5',title:'RESTITUIÇÃO UNILATERAL SEM IPTU/TAXAS',
  template:'PGTO DE [NOME DO TITULAR] REF. DISTRATO DE VENDA CANCELADA QUADRA [QUADRA] LOTE [LOTE] LOTEAMENTO [LOTEAMENTO] NO VALOR DE R$ [VALOR TOTAL] ([VALOR POR EXTENSO]) EM [QUANTIDADE] ([QUANTIDADE POR EXTENSO]) PARCELA(S), COM OS VENCIMENTOS: [DESCRIÇÃO DAS PARCELAS]. A RESTITUIÇÃO SERÁ EFETUADA APÓS SOLICITAÇÃO DO CLIENTE.'},
 {id:'6',title:'RESTITUIÇÃO SEM IPTU',
  template:'PGTO DE [NOME DO(S) TITULAR(ES)], INSCRITO(S) NO CPF/MF SOB O(S) Nº(S) [CPF DO(S) TITULAR(ES)] REF. DISTRATO DE VENDA CANCELADA QUADRA [QUADRA] LOTE [LOTE] LOTEAMENTO [LOTEAMENTO] NO VALOR DE R$ [VALOR TOTAL] ([VALOR POR EXTENSO]) EM [QUANTIDADE] ([QUANTIDADE POR EXTENSO]) PARCELA(S), COM OS VENCIMENTOS: [DESCRIÇÃO DAS PARCELAS]. ATRAVÉS DE TRANSFERÊNCIA BANCÁRIA PARA [DADOS BANCÁRIOS] EM NOME DE [NOME DO BENEFICIÁRIO], INSCRITO NO CPF/MF SOB O Nº [CPF DO BENEFICIÁRIO].'},
 {id:'7',title:'RESTITUIÇÃO COM IPTU',
  template:'PGTO DE [NOME DO(S) TITULAR(ES)], INSCRITO(S) NO CPF/MF SOB O(S) Nº(S) [CPF DO(S) TITULAR(ES)] REF. DISTRATO DE VENDA CANCELADA QUADRA [QUADRA] LOTE [LOTE] LOTEAMENTO [LOTEAMENTO] NO VALOR DE R$ [VALOR TOTAL] ([VALOR POR EXTENSO]) EM [QUANTIDADE] ([QUANTIDADE POR EXTENSO]) PARCELA(S), COM OS VENCIMENTOS: [DESCRIÇÃO DAS PARCELAS]. PARCELAS DESTINADAS AO IPTU/TAXAS: [PARCELAS DESTINADAS AO IPTU/TAXAS], REF. ANO [ANO/PERÍODO], VIA BOLETO(S). SALDO DESTINADO AO TITULAR: [PARCELAS DESTINADAS AO TITULAR], ATRAVÉS DE TRANSFERÊNCIA BANCÁRIA PARA [DADOS BANCÁRIOS] EM NOME DE [NOME DO BENEFICIÁRIO], INSCRITO NO CPF/MF SOB O Nº [CPF DO BENEFICIÁRIO].'},
 {id:'8',title:'AMORTIZAÇÃO SEM IPTU',
  template:'PGTO DE [NOME DO(S) TITULAR(ES)], INSCRITO(S) NO CPF/MF SOB O(S) Nº(S) [CPF DO(S) TITULAR(ES)] REF. DISTRATO DE VENDA CANCELADA QUADRA [QUADRA] LOTE [LOTE] LOTEAMENTO [LOTEAMENTO] NO VALOR DE R$ [VALOR TOTAL] ([VALOR POR EXTENSO]) EM [QUANTIDADE] ([QUANTIDADE POR EXTENSO]) PARCELA(S), COM OS VENCIMENTOS: [DESCRIÇÃO DAS PARCELAS]. VIA BOLETO BANCÁRIO PARA AMORTIZAÇÃO NA QUADRA [QUADRA DE DESTINO] LOTE [LOTE DE DESTINO] LOTEAMENTO [LOTEAMENTO DE DESTINO] EM NOME DE [NOME DO BENEFICIÁRIO], INSCRITO NO CPF/MF SOB O Nº [CPF DO BENEFICIÁRIO].'},
 {id:'9',title:'AMORTIZAÇÃO COM IPTU',
  template:'PGTO DE [NOME DO(S) TITULAR(ES)], INSCRITO(S) NO CPF/MF SOB O(S) Nº(S) [CPF DO(S) TITULAR(ES)] REF. DISTRATO DE VENDA CANCELADA QUADRA [QUADRA] LOTE [LOTE] LOTEAMENTO [LOTEAMENTO] NO VALOR DE R$ [VALOR TOTAL] ([VALOR POR EXTENSO]) EM [QUANTIDADE] ([QUANTIDADE POR EXTENSO]) PARCELA(S), COM OS VENCIMENTOS: [DESCRIÇÃO DAS PARCELAS]. PARCELAS DESTINADAS AO IPTU/TAXAS: [PARCELAS DESTINADAS AO IPTU/TAXAS], REF. ANO [ANO/PERÍODO], VIA BOLETO(S). SALDO DESTINADO À AMORTIZAÇÃO: [PARCELAS DESTINADAS À AMORTIZAÇÃO], VIA BOLETO BANCÁRIO PARA AMORTIZAÇÃO NA QUADRA [QUADRA DE DESTINO] LOTE [LOTE DE DESTINO] LOTEAMENTO [LOTEAMENTO DE DESTINO] EM NOME DE [NOME DO BENEFICIÁRIO], INSCRITO NO CPF/MF SOB O Nº [CPF DO BENEFICIÁRIO].'},
 {id:'10',title:'SENTENÇA – PAGAMENTO JUDICIAL',
  template:'PGTO DE [NOME DO(S) BENEFICIÁRIO(S)], INSCRITO(S) NO CPF/MF SOB O(S) Nº(S) [CPF DO(S) BENEFICIÁRIO(S)] REF. [NATUREZA DO ACORDO OU CONDENAÇÃO JUDICIAL] QUADRA [QUADRA] LOTE [LOTE] LOTEAMENTO [LOTEAMENTO] NO VALOR DE R$ [VALOR TOTAL] ([VALOR POR EXTENSO]) EM [QUANTIDADE] ([QUANTIDADE POR EXTENSO]) PARCELA(S), COM OS VENCIMENTOS: [DESCRIÇÃO DAS PARCELAS]. PAGAMENTO POR [TRANSFERÊNCIA BANCÁRIA / GUIA JUDICIAL] EM NOME DE [NOME DO BENEFICIÁRIO], INSCRITO NO CPF/MF SOB O Nº [CPF DO BENEFICIÁRIO]. PROCESSO JUDICIAL Nº [NÚMERO DO PROCESSO JUDICIAL].'},
 {id:'11',title:'SENTENÇA – HISTÓRICO CONTÁBIL',
  template:'[NATUREZA DO ACORDO OU CONDENAÇÃO JUDICIAL] QUADRA [QUADRA] LOTE [LOTE] LOTEAMENTO [LOTEAMENTO]. PROCESSO JUDICIAL Nº [NÚMERO DO PROCESSO].'}
];
const units = ['', 'UM', 'DOIS', 'TRÊS', 'QUATRO', 'CINCO', 'SEIS', 'SETE', 'OITO', 'NOVE'];
const teens = ['DEZ','ONZE','DOZE','TREZE','QUATORZE','QUINZE','DEZESSEIS','DEZESSETE','DEZOITO','DEZENOVE'];
const tens = ['', '', 'VINTE','TRINTA','QUARENTA','CINQUENTA','SESSENTA','SETENTA','OITENTA','NOVENTA'];
const hundreds = ['', 'CENTO','DUZENTOS','TREZENTOS','QUATROCENTOS','QUINHENTOS','SEISCENTOS','SETECENTOS','OITOCENTOS','NOVECENTOS'];
function group(n: number): string {
 if(n===100)return 'CEM';
 const a=Math.floor(n/100), b=n%100;
 return [a?hundreds[a]:'',b?(b<10?units[b]:b<20?teens[b-10]:[tens[Math.floor(b/10)],units[b%10]].filter(Boolean).join(' E ')):''].filter(Boolean).join(' E ');
}
function integerWords(n:number):string {
 if(!Number.isSafeInteger(n)||n<0||n>999999999)return '';
 if(n===0)return 'ZERO';
 const million=Math.floor(n/1000000),thousand=Math.floor(n%1000000/1000),rest=n%1000;
 const parts:string[]=[];
 if(million)parts.push(million===1?'UM MILHÃO':group(million)+' MILHÕES');
 if(thousand)parts.push(thousand===1?'MIL':group(thousand)+' MIL');
 if(rest)parts.push(group(rest));
 return parts.join(rest && (rest<100 || rest%100===0) ? ' E ' : ' ');
}
export function moneyWords(value:number):string {
 if(!Number.isFinite(value)||value<0||value>999999999)return '';
 const centsTotal=Math.round(value*100),reais=Math.floor(centsTotal/100),cents=centsTotal%100;
 return [reais ? integerWords(reais)+(reais===1?' REAL':' REAIS'):'',cents?integerWords(cents)+(cents===1?' CENTAVO':' CENTAVOS'):''].filter(Boolean).join(' E ') || 'ZERO REAL';
}
const money=(n:number)=>n.toLocaleString('pt-BR',{minimumFractionDigits:2,maximumFractionDigits:2});
const dateBR=(s:string)=>{const m=/^(\d{4})-(\d{2})-(\d{2})/.exec(s);return m?m[3]+'/'+m[2]+'/'+m[1]:s;};
export function financialCommentValues(task:ProcessTask):Record<string,string> {
 const a=task.agreementData, d=task.adminCancellationData,bank=a?.clientBankDetails;
 const installments=a?.applicantInstallments?.length?a.applicantInstallments:undefined;
 const saved=deriveProcessCommentSchedule(task);
 const count=saved.warning?0:(saved.count||installments?.length||d?.refundInstallmentsCount||a?.installmentsCount||0);
 // A fonte do valor é a mesma usada no demonstrativo financeiro do Resumo.
 const amount=commentScheduledTotal(task)??canonicalCommentRefund(task);
 const detail=saved.warning?'':(saved.description||installments?.map(i=>'PARC. '+i.number+(i.dueDate?' · VENC. '+dateBR(i.dueDate):'')+' DE R$ '+money(i.amount)).join('; ') || bank?.installmentsSummary || '');
 const bankDetails=bank?[bank.bankName,bank.agency?'AG. '+bank.agency:'',bank.accountNumber?'CONTA '+bank.accountNumber:'',bank.pixKey?'PIX '+bank.pixKey:''].filter(Boolean).join(', '):[task.payment?.bank,task.payment?.agency?'AG. '+task.payment.agency:'',task.payment?.account?'CONTA '+task.payment.account:''].filter(Boolean).join(', ');
 const year=d?.iptuYearsDescription||a?.iptuPaymentPeriod||a?.iptuPeriod||'';
 return enrichProcessCommentFields(task,{
 'QUADRA':task.quadra||'', 'LOTE':task.lote||'', 'LOTEAMENTO':(task.loteamento||task.enterprise||'').replace(/^\s*LOTEAMENTO\s+/i,'').trim(),
 'NOME DO TITULAR':task.clientName||'', 'NOME DO(S) TITULAR(ES)':task.clientName||'',
 'CPF DO(S) TITULAR(ES)':task.clientDoc||'', 'ANO/PERÍODO':year,
 'VALOR TOTAL':amount!==undefined?money(amount):'', 'VALOR POR EXTENSO':amount!==undefined?moneyWords(amount):'',
 'QUANTIDADE':count>0?String(count):'', 'QUANTIDADE POR EXTENSO':count>0?integerWords(count):'',
 'DESCRIÇÃO DAS PARCELAS':detail, 'DADOS BANCÁRIOS':bankDetails,
 'NOME DO BENEFICIÁRIO':bank?.beneficiaryName||task.payment?.beneficiary||'',
 'CPF DO BENEFICIÁRIO':bank?.cpfCnpj||'',
 'NOME DO(S) BENEFICIÁRIO(S)':bank?.beneficiaryName||task.payment?.beneficiary||'',
 'CPF DO(S) BENEFICIÁRIO(S)':bank?.cpfCnpj||'',
 'NATUREZA DO ACORDO OU CONDENAÇÃO JUDICIAL':a?.agreementReferenceType||a?.terminationReason||'',
 'TRANSFERÊNCIA BANCÁRIA / GUIA JUDICIAL':bank?.paymentMethodType||'',
 'MUNICÍPIO/UF':'','PARCELAS DESTINADAS AO IPTU/TAXAS':'',
 'PARCELAS DESTINADAS AO TITULAR':'','PARCELAS DESTINADAS À AMORTIZAÇÃO':'',
 'QUADRA DE DESTINO':'','LOTE DE DESTINO':'','LOTEAMENTO DE DESTINO':'',
 'NÚMERO DO PROCESSO JUDICIAL':'','NÚMERO DO PROCESSO':''
 });
}

/**
 * Modelos de comentários financeiros não devem obrigar a inserir novamente
 * campos opcionais. Se não houver cronograma/período, omitir SOMENTE a frase
 * correspondente, preservando valor líquido, titular, imóvel e outras fontes.
 */
export function renderProcessFinancialComment(
 template:string,values:Record<string,string>,options:{hasDueDates?:boolean}={}
):{text:string;missing:string[];omitted:string[]}{
 let prepared=template;
 const omitted:string[]=[];
 const absent=(key:string)=>!values[key]?.trim();
 const uses=(key:string)=>template.includes('['+key+']');
 // O histórico judicial dos modelos não exige nº de processo para existir:
 // acrescentar a referência apenas quando ela está confirmada no cadastro.
 if((uses('NÚMERO DO PROCESSO JUDICIAL')||uses('NÚMERO DO PROCESSO'))&&absent('NÚMERO DO PROCESSO JUDICIAL')&&absent('NÚMERO DO PROCESSO')){
  const before=prepared;
  prepared=prepared.replace(/\s*(?:REFERENTE AO\s+)?PROCESSO JUDICIAL Nº \[(?:NÚMERO DO PROCESSO JUDICIAL|NÚMERO DO PROCESSO)\]\./gi,'');
  if(before!==prepared)omitted.push('Número do processo judicial não cadastrado');
 }
 // Evitar a frase "via boleto" sem parcelas efetivamente destinadas ao IPTU.
 if(uses('PARCELAS DESTINADAS AO IPTU/TAXAS')&&absent('PARCELAS DESTINADAS AO IPTU/TAXAS')){
  prepared=prepared.replace(/\s*PARCELAS DESTINADAS AO IPTU\/TAXAS:\s*\[PARCELAS DESTINADAS AO IPTU\/TAXAS\],?\s*REF\.\s*ANO\s*\[ANO\/PERÍODO\],?\s*VIA BOLETO\(S\)\./gi,'');
  prepared=prepared.replace(/\s*REF\.\s*IPTU\/TAXAS ANO\s*\[ANO\/PERÍODO\]\.\s*PARCELAS DESTINADAS AO IPTU\/TAXAS:\s*\[PARCELAS DESTINADAS AO IPTU\/TAXAS\]\./gi,'');
 }
 // O comentário pode afirmar que a restituição depende de solicitação sem
 // inventar a divisão das parcelas ou atribuir todo o saldo a duas rubricas.
 if(uses('PARCELAS DESTINADAS AO TITULAR')&&absent('PARCELAS DESTINADAS AO TITULAR')){
  prepared=prepared.replace(/SALDO DESTINADO AO TITULAR:\s*\[PARCELAS DESTINADAS AO TITULAR\],\s*A SER RESTITUÍDO APÓS SOLICITAÇÃO DO CLIENTE\./gi,
   'A RESTITUIÇÃO SERÁ EFETUADA APÓS SOLICITAÇÃO DO CLIENTE.');
  prepared=prepared.replace(/SALDO DESTINADO AO TITULAR:\s*\[PARCELAS DESTINADAS AO TITULAR\],?\s*/gi,'');
 }
 if(uses('QUANTIDADE')&&absent('QUANTIDADE')){
  prepared=prepared.replace(/,?\s*EM \[QUANTIDADE\]\s*\(\[QUANTIDADE POR EXTENSO\]\)\s*PARCELA\(S\),?\s*COM OS VENCIMENTOS:\s*\[DESCRIÇÃO DAS PARCELAS\]\.?/gi,'.');
  prepared=prepared.replace(/,?\s*EM \[QUANTIDADE\]\s*\(\[QUANTIDADE POR EXTENSO\]\)\s*PARCELA\(S\)\.?/gi,'.');
  omitted.push('Parcelamento não cadastrado');
 }else if(uses('QUANTIDADE')&&uses('DESCRIÇÃO DAS PARCELAS')&&absent('DESCRIÇÃO DAS PARCELAS')){
  prepared=prepared.replace(/,?\s*COM OS VENCIMENTOS:\s*\[DESCRIÇÃO DAS PARCELAS\]/gi,'');
  omitted.push('Datas ou valores das parcelas não cadastrados');
 }else if(uses('DESCRIÇÃO DAS PARCELAS')&&options.hasDueDates===false){
  prepared=prepared.replace(/COM OS VENCIMENTOS:/gi,'COM OS VALORES POR PARCELA:');
  omitted.push('Vencimentos ainda não registrados; preservados apenas os valores das parcelas');
 }
 if(uses('ANO/PERÍODO')&&absent('ANO/PERÍODO')){
  prepared=prepared.replace(/\s*ANO\s*\[ANO\/PERÍODO\]/gi,'');
  prepared=prepared.replace(/\s*,?\s*REF\.\s*ANO\s*\[ANO\/PERÍODO\]/gi,'');
  omitted.push('Exercício de IPTU não informado');
 }
 if(uses('PARCELAS DESTINADAS AO IPTU/TAXAS')&&absent('PARCELAS DESTINADAS AO IPTU/TAXAS')){
  prepared=prepared.replace(/\s*,?\s*PARCELAS DESTINADAS AO IPTU\/TAXAS:\s*\[PARCELAS DESTINADAS AO IPTU\/TAXAS\][,.]?/gi,'.');
  omitted.push('Destinação ao IPTU sem valor calculado');
 }
 if(uses('PARCELAS DESTINADAS AO TITULAR')&&absent('PARCELAS DESTINADAS AO TITULAR')){
  prepared=prepared.replace(/\s*(?:(?:AS DEMAIS PARCELAS|SALDO DESTINADO AO TITULAR):\s*\[PARCELAS DESTINADAS AO TITULAR\][,]?\s*(?:SERÃO|A SER) [^.!?]+[.!?]|PARCELAS DESTINADAS AO TITULAR:\s*\[PARCELAS DESTINADAS AO TITULAR\][.!?]?)/gi,'');
  omitted.push('Destinação ao titular ainda não calculada');
 }
 if(uses('PARCELAS DESTINADAS À AMORTIZAÇÃO')&&absent('PARCELAS DESTINADAS À AMORTIZAÇÃO')){
  prepared=prepared.replace(/(?:AS DEMAIS PARCELAS|SALDO DESTINADO À AMORTIZAÇÃO):\s*\[PARCELAS DESTINADAS À AMORTIZAÇÃO\],?\s*(?:SERÃO|A SER) [^.!?]+[.!?]/gi,'');
 }
 prepared=prepared.replace(/\.{2,}/g,'.').replace(/\s+([,.])/g,'$1').replace(/,\s*\./g,'.');
 const result=renderFinancialComment(prepared,values);
 return {...result,omitted};
}
export function renderFinancialComment(template:string,values:Record<string,string>):{text:string;missing:string[]} {
 const missing:string[]=[];
 const text=template.replace(/\[([^\]]+)\]/g,(original,key:string)=>{
 const value=values[key]?.trim();
 if(!value){if(!missing.includes(key))missing.push(key);return original;}
 return value;
 });
 return {text,missing};
}
