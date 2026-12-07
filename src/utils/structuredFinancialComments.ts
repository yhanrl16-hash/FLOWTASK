import {GENERATOR_FINANCIAL_MODEL_IDS,generatorModelDefault} from './generatorCommentCatalog';
import {renderFinancialComment,moneyWords,financialCommentValues} from './financialCommentTemplates';
import {integerExtenso,parseBRL} from './commentInstallments';
import type {ProcessTask} from '../types';
import {canonicalDistratoAllocation} from './canonicalDistratoAllocation';
import {confirmedDistratoCommentValues} from './distratoCommentValues';
import {deriveProcessCommentSchedule} from './commentProcessBindings';
import {buildFinancialSummary} from './financialSummary';
import {calculateDistratoTotals} from './processCalculations';
import {paymentAllocationsFromEntries} from './adminPaymentSynchronization';
import {processPaymentSources} from './processPaymentSources';
import {validPaymentDay} from './paymentDataValidation';

export type StructuredInstallment={id:string;dueDate:string;amount:string;number?:number;purpose?:string};

/** IDs e textos canônicos compartilhados com Financeiro/Simulação.
 * A revisão foi feita com MODELO DE COMENTARIOS.rtf. Dados pessoais do
 * exemplo não são inseridos nos modelos nem nos testes. */
export const STRUCTURED_COMMENT_MODEL_IDS=[
 ...Object.keys(GENERATOR_FINANCIAL_MODEL_IDS),'iptu_lixo_nao_recuperavel'
] as const;

export function isStructuredCommentModel(model:string):boolean{
 return (STRUCTURED_COMMENT_MODEL_IDS as readonly string[]).includes(model);
}

/** A única referência temporal fixa do modelo legado era "2026".
 * Torná-la variável sem modificar o modelo salvo nas demais guias. */
export function structuredCommentTemplate(model:string,configured?:string):string{
 const fallback=generatorModelDefault(model);
 if(model==='iptu_lixo_nao_recuperavel'&&(!configured||configured===fallback))
  return fallback.replace('IPTU E LIXO 2026','IPTU E LIXO [ANO/PERÍODO]');
 return configured||fallback;
}

export function structuredCommentKeys(template:string):string[]{
 return [...new Set([...template.matchAll(/\[([^\[\]\r\n]+)\]/g)].map(hit=>hit[1].trim()))];
}

export const STRUCTURED_FIELD_GROUPS=[
 {name:'Cliente e imóvel',keys:['NOME DO TITULAR','NOME DO(S) TITULAR(ES)','CPF DO(S) TITULAR(ES)',
  'NOME DO BENEFICIÁRIO','CPF DO BENEFICIÁRIO','NOME DO(S) BENEFICIÁRIO(S)','CPF DO(S) BENEFICIÁRIO(S)',
  'MUNICÍPIO/UF','QUADRA','LOTE','LOTEAMENTO','QUADRA DE DESTINO','LOTE DE DESTINO','LOTEAMENTO DE DESTINO']},
 {name:'Valores e condições',keys:['VALOR TOTAL','VALOR POR EXTENSO','ANO/PERÍODO',
  'NATUREZA DO ACORDO OU CONDENAÇÃO JUDICIAL','NÚMERO DO PROCESSO JUDICIAL','NÚMERO DO PROCESSO']},
 {name:'Parcelas e destinações',keys:['QUANTIDADE','QUANTIDADE POR EXTENSO','DESCRIÇÃO DAS PARCELAS',
  'PARCELAS DESTINADAS AO IPTU/TAXAS','PARCELAS DESTINADAS AO TITULAR',
  'PARCELAS DESTINADAS À AMORTIZAÇÃO']},
 {name:'Pagamento e dados complementares',keys:['DADOS BANCÁRIOS',
  'TRANSFERÊNCIA BANCÁRIA / GUIA JUDICIAL','paymentProcessNumber','paymentDate']},
] as const;

export function structuredCommentGroups(template:string):{name:string;keys:string[]}[]{
 const keys=structuredCommentKeys(template);
 const mapped=new Set<string>(STRUCTURED_FIELD_GROUPS.flatMap(group=>[...group.keys]));
 const known=STRUCTURED_FIELD_GROUPS.map(group=>({
  name:group.name,keys:keys.filter(key=>(group.keys as readonly string[]).includes(key))
 })).filter(group=>group.keys.length>0);
 const custom=keys.filter(key=>!mapped.has(key));
 return custom.length?[...known,{name:'Outros dados do modelo',keys:custom}]:known;
}
/** Rótulos de tela não modificam os tokens dos modelos originais. */
const FIELD_LABELS:Record<string,string>={
 'paymentProcessNumber':'Número do processo de pagamento',
 'paymentDate':'Data de pagamento',
 'VALOR TOTAL':'Valor total (R$)',
 'VALOR POR EXTENSO':'Valor por extenso',
 'ANO/PERÍODO':'Ano ou período de referência',
 'QUANTIDADE':'Quantidade de parcelas',
 'QUANTIDADE POR EXTENSO':'Quantidade por extenso',
 'DESCRIÇÃO DAS PARCELAS':'Descrição das parcelas e vencimentos',
 'PARCELAS DESTINADAS AO IPTU/TAXAS':'Parcelas destinadas ao IPTU/taxas',
 'PARCELAS DESTINADAS AO TITULAR':'Parcelas destinadas ao titular',
 'PARCELAS DESTINADAS À AMORTIZAÇÃO':'Parcelas destinadas à amortização',
 'DADOS BANCÁRIOS':'Dados bancários do favorecido'
};
export const structuredCommentFieldLabel=(key:string):string=>FIELD_LABELS[key]||key;
const money=(value:number)=>value.toLocaleString('pt-BR',{minimumFractionDigits:2,maximumFractionDigits:2});
const cleanDate=(date:string)=>{
 if(!/^\d{4}-\d{2}-\d{2}$/.test(date))return '';
 const [year,month,day]=date.split('-').map(Number);
 const parsed=new Date(Date.UTC(year,month-1,day));
 return parsed.getUTCFullYear()===year&&parsed.getUTCMonth()===month-1&&parsed.getUTCDate()===day
  ?String(day).padStart(2,'0')+'/'+String(month).padStart(2,'0')+'/'+year:'';
};

/** Na Simulação, o total dos modelos de distrato é o saldo após retenção,
 * antes das destinações. Não mudar o conceito de provisionado nos demais consumidores. */
export function structuredProcessCommentValues(task:ProcessTask,model:string):{fields:Record<string,string>;notice?:string;installments?:StructuredInstallment[];admZeroRefund?:boolean}{
 const fields=financialCommentValues(task);
 if(!['unilateral_with','unilateral_without','refund_with','refund_without','amort_with','amort_without'].includes(model)||
  !['Distrato Unilateral','Distrato Bilateral'].includes(task.category))return {fields};
 const summary=buildFinancialSummary(task);
 const canonical=canonicalDistratoAllocation(task);
 const verified=canonical||confirmedDistratoCommentValues(task);
 const d=task.distratoData;
 const finite=(v:unknown):v is number=>typeof v==='number'&&Number.isFinite(v)&&v>=0;
 const cents=(v:number)=>Math.round(v*100);
 let gross:number|undefined=canonical?.base;
 // Totais persistidos devem conferir com o cálculo da tela; dados incompletos
 // não são tratados como uma retenção zero.
 if(gross===undefined&&d&&finite(d.totalPaidAmount)&&finite(d.calculatedRetentionAmount)){
  const calculated=calculateDistratoTotals(d);
  if(cents(calculated.totalPaidAmount)===cents(d.totalPaidAmount)&&cents(calculated.calculatedRetentionAmount)===cents(d.calculatedRetentionAmount))
   gross=Math.max(0,cents(d.totalPaidAmount)-cents(d.calculatedRetentionAmount))/100;
 }
 if(gross===undefined&&verified)gross=(cents(verified.iptu)+cents(verified.costs)+cents(verified.provisioned))/100;
 if(gross===undefined&&!summary.importedFinancials&&finite(task.adminCancellationData?.refundBaseAmount))gross=summary.allocationBase;
 if(gross===undefined){
  return {fields:{...fields,'VALOR TOTAL':'','VALOR POR EXTENSO':'','QUANTIDADE':'','QUANTIDADE POR EXTENSO':'','DESCRIÇÃO DAS PARCELAS':''},
   notice:'Valor após retenção não confirmado na origem. Confira a Tela de Distrato ou informe os dados manualmente.'};
 }
 fields['VALOR TOTAL']=money(gross);
 fields['VALOR POR EXTENSO']=moneyWords(gross);
 const allocations=paymentAllocationsFromEntries(task);
 const sources=processPaymentSources(task);
 const rows=summary.allocationRows;
 const parcels:{number:number;amountCents:number;date:string}[]=[];
 // Valores programados no ADM são a distribuição do saldo, não os débitos brutos.
 // Em saldo zero, aceitar a programação somente se fechar com o saldo e a prioridade IPTU/custas.
 const iptuDebt=canonical?.iptu??rows.find(row=>row.number===1)?.amount??d?.outstandingIptuAmount;
 const costsDebt=canonical?.costs??rows.find(row=>row.number===2)?.amount??d?.outstandingSaleCostsAmount;
 const available=cents(gross);
 const expectedIptu=finite(iptuDebt)?Math.min(available,cents(iptuDebt)):undefined;
 const expectedCosts=expectedIptu!==undefined&&finite(costsDebt)?Math.min(available-expectedIptu,cents(costsDebt)):undefined;
 const zeroRefund=summary.provisioned===0&&available>0&&expectedIptu!==undefined&&expectedCosts!==undefined&&expectedIptu+expectedCosts===available;
 const admIptu=allocations.iptu?.amount,admCosts=allocations.costs?.amount;
 const admAmountsMatch=zeroRefund&&(finite(admIptu)?cents(admIptu)===expectedIptu:expectedIptu===0)&&(finite(admCosts)?cents(admCosts)===expectedCosts:expectedCosts===0);
 const admZeroRefund=zeroRefund&&(Boolean(canonical)||admAmountsMatch);
 if(zeroRefund&&!admZeroRefund){
  fields['QUANTIDADE']='';fields['QUANTIDADE POR EXTENSO']='';fields['DESCRIÇÃO DAS PARCELAS']='';
  fields['PARCELAS DESTINADAS AO TITULAR']='R$ 0,00';
  return {fields,admZeroRefund:true,notice:'Confira a distribuição do saldo no Cancelamento ADM. O IPTU deve ser priorizado e as custas limitadas ao restante; não há restituição ao titular.'};
 }
 for(const [key,number] of [['iptu',1],['costs',2]] as const){
  const amount=admZeroRefund?(key==='iptu'?expectedIptu!:expectedCosts!)/100:verified?verified[key]:rows.find(row=>row.number===number)?.amount;
  if(finite(amount)&&cents(amount)>0)parcels.push({number,amountCents:cents(amount),date:allocations[key]?.paymentDate||''});
 }
 const refundSources=sources.filter(source=>source.id.startsWith('refund:'));
 const schedule=deriveProcessCommentSchedule(task);
 const grossMaintenance=schedule.allocationBreakdown&&schedule.source==='maintenance'&&schedule.totalCents===cents(gross)?task.installmentMaintenance:undefined;
 const savedRefunds=admZeroRefund?[]:grossMaintenance?.rows?.filter(row=>row.number>=3)||[];
 // Preservar a divisão da manutenção bruta quando ela fecha com a origem.
 // Vencimento só pode ser associado quando a parcela de pagamento coincide.
 if(savedRefunds.length){
  for(const [index,row] of savedRefunds.entries()){
   if(row.amountCents<=0)continue;
   const source=refundSources[index];
   const matches=refundSources.length===savedRefunds.length&&source?.amountCents===row.amountCents;
   const links=matches?(task.paymentEntries||[]).filter(entry=>entry.sourceId===source.id&&entry.status!=='cancelado'):[];
   const dates=[...new Set(links.map(entry=>entry.plannedDate))];
   const date=matches?(links.length?(dates.length===1?dates[0]:''):source.dueDate):'';
   parcels.push({number:row.number,amountCents:row.amountCents,date});
  }
 }else if(!admZeroRefund)for(const [index,source] of refundSources.entries()){
  const links=(task.paymentEntries||[]).filter(entry=>entry.sourceId===source.id&&entry.status!=='cancelado');
  const dates=[...new Set(links.map(entry=>entry.plannedDate))];
  const date=links.length?(dates.length===1?dates[0]:''):source.dueDate;
  parcels.push({number:index+3,amountCents:source.amountCents,date});
 }
 const sum=parcels.reduce((total,row)=>total+row.amountCents,0);
 if(!parcels.length||sum!==cents(gross)){
  fields['QUANTIDADE']='';fields['QUANTIDADE POR EXTENSO']='';fields['DESCRIÇÃO DAS PARCELAS']='';
  const known=parcels.filter(row=>row.number<=2).map(row=>'PARC. '+row.number+': '+(validPaymentDay(row.date)?cleanDate(row.date):'DATA NÃO INFORMADA')+' DE R$ '+money(row.amountCents/100)).join(' - ');
  return {fields,notice:'A distribuição cadastrada não fecha com o valor após retenção. Confira os valores e as parcelas na origem antes de usar o comentário.'+(known?' Destinações registradas: '+known+'.':'')};
 }
 // Quando não há IPTU ou custas, a numeração começa em 1; quando há
 // destinações, conservar a identidade 1=IPTU, 2=custas e 3+=titular.
 const noCharges=!parcels.some(row=>row.number<=2);
 if(admZeroRefund){
  fields['PARCELAS DESTINADAS AO IPTU/TAXAS']=parcels.map(row=>(row.number===1?'IPTU/TAXAS':'CUSTAS')+': R$ '+money(row.amountCents/100)+(validPaymentDay(row.date)?' - DATA '+cleanDate(row.date):'')).join('; ');
  fields['PARCELAS DESTINADAS AO TITULAR']='R$ 0,00';
 }
 // O saldo destinado ao titular só é apresentado quando a distribuição
 // completa fecha; não reutilizar o bruto como restituição.
 if(!noCharges&&!fields['PARCELAS DESTINADAS AO TITULAR']){
  const refundCents=parcels.filter(row=>row.number>=3).reduce((total,row)=>total+row.amountCents,0);
  if(refundCents>0)fields['PARCELAS DESTINADAS AO TITULAR']='R$ '+money(refundCents/100);
 }
 fields['QUANTIDADE']=String(parcels.length);
 fields['QUANTIDADE POR EXTENSO']=integerExtenso(parcels.length).toUpperCase();
 fields['DESCRIÇÃO DAS PARCELAS']=parcels.map((row,index)=>
  'PARC. '+(noCharges||admZeroRefund?index+1:row.number)+': '+(validPaymentDay(row.date)?cleanDate(row.date):'DATA NÃO INFORMADA')+' DE R$ '+money(row.amountCents/100)).join(' - ');
 const installments=parcels.map((row,index)=>({
  id:'source-parcel-'+row.number,number:noCharges||admZeroRefund?index+1:row.number,
  purpose:noCharges?'Restituição':row.number===1?'IPTU / Taxas':row.number===2?'Custas':'Restituição',
  dueDate:validPaymentDay(row.date)?row.date:'',amount:money(row.amountCents/100)
 }));
 return {fields,installments,admZeroRefund,...(parcels.some(row=>!validPaymentDay(row.date))?{notice:'Há parcelas sem data cadastrada ou com datas de vínculos diferentes. Confira ou complete os vencimentos antes de utilizar o texto.'}:{})};
}

export function buildStructuredComment(input:{
 template:string;automatic?:Record<string,string>;edits?:Record<string,string>;
 installments?:StructuredInstallment[];
}):{text:string;fields:Record<string,string>;missing:string[];issues:string[]}{
 const {template,automatic={},edits={},installments=[]}=input;
 const keys=structuredCommentKeys(template);
 const values:Record<string,string>={};
 for(const key of keys)values[key]=Object.hasOwn(edits,key)?edits[key]:automatic[key]||'';
 const issues:string[]=[];
 if(keys.includes('VALOR TOTAL')&&values['VALOR TOTAL'].trim()){
  const parsed=parseBRL(values['VALOR TOTAL']);
  if(parsed===null){
   issues.push('Valor total inválido: informe um valor monetário, por exemplo 1.913,81.');
  }else{
   values['VALOR TOTAL']=money(parsed);
   // Valor por extenso é calculado novamente quando o usuário edita o total.
   if(!Object.hasOwn(edits,'VALOR POR EXTENSO')&&
     (Object.hasOwn(edits,'VALOR TOTAL')||!values['VALOR POR EXTENSO']?.trim()))
    values['VALOR POR EXTENSO']=moneyWords(parsed);
  }
 }
 if(keys.includes('QUANTIDADE')&&values['QUANTIDADE'].trim()){
  const count=Number(values['QUANTIDADE']);
  if(!Number.isSafeInteger(count)||count<1||count>999){
   issues.push('Quantidade inválida: informe um número inteiro positivo de parcelas.');
  }else if(!Object.hasOwn(edits,'QUANTIDADE POR EXTENSO')&&
    (Object.hasOwn(edits,'QUANTIDADE')||!values['QUANTIDADE POR EXTENSO']?.trim())){
   values['QUANTIDADE POR EXTENSO']=integerExtenso(count).toLocaleUpperCase('pt-BR');
  }
 }
 if(installments.length){
  const valid=installments.every(row=>row.dueDate&&cleanDate(row.dueDate)&&parseBRL(row.amount)!==null);
  if(!valid){
   issues.push('Preencha valor e data de vencimento válidos em cada parcela.');
   values['DESCRIÇÃO DAS PARCELAS']='';
  }else{
   values['DESCRIÇÃO DAS PARCELAS']=installments.map((row,index)=>
    'PARC. '+(row.number??index+1)+': '+cleanDate(row.dueDate)+' DE R$ '+money(parseBRL(row.amount)!)).join(' - ');
   values['QUANTIDADE']=String(installments.length);
   if(!Object.hasOwn(edits,'QUANTIDADE POR EXTENSO'))
    values['QUANTIDADE POR EXTENSO']=integerExtenso(installments.length).toLocaleUpperCase('pt-BR');
   const total=parseBRL(values['VALOR TOTAL']||'');
   if(total!==null){
    const sum=installments.reduce((acc,row)=>acc+Math.round(parseBRL(row.amount)!*100),0);
    if(sum!==Math.round(total*100))issues.push(
     'A soma das parcelas (R$ '+money(sum/100)+') não confere com o valor total (R$ '+money(total)+'). Confira antes de copiar.');
   }
  }
 }
 if(keys.includes('paymentDate')&&values.paymentDate?.trim()){
  const formatted=cleanDate(values.paymentDate);
  if(formatted)values.paymentDate=formatted;
  else issues.push('Data de pagamento inválida: informe uma data no calendário.');
 }
 // A restituição explicitamente zerada não pode prometer transferência ou
 // exigir dados bancários de um pagamento que não existirá.
 const zeroHolder=values['PARCELAS DESTINADAS AO TITULAR']?.trim()==='R$ 0,00';
 const prepared=zeroHolder?template
  .replace(/(SALDO DESTINADO AO TITULAR:\s*\[PARCELAS DESTINADAS AO TITULAR\]),\s*A SER RESTITUÍDO APÓS SOLICITAÇÃO DO CLIENTE\./gi,'$1 (SEM RESTITUIÇÃO AO TITULAR).')
  .replace(/(SALDO DESTINADO AO TITULAR:\s*\[PARCELAS DESTINADAS AO TITULAR\]),\s*ATRAVÉS DE TRANSFERÊNCIA BANCÁRIA PARA \[DADOS BANCÁRIOS\] EM NOME DE \[NOME DO BENEFICIÁRIO\], INSCRITO NO CPF\/MF SOB O Nº \[CPF DO BENEFICIÁRIO\]\./gi,'$1 (SEM RESTITUIÇÃO AO TITULAR).'):template;
 const result=renderFinancialComment(prepared,values);
 return {text:result.text,fields:values,missing:result.missing,issues};
}

/** Apenas a estação de comentários: o texto final é um parágrafo, não muda modelos
 * configurados nem textos históricos. Campos derivados não aceitam rascunhos antigos. */
export function buildCompactStructuredComment(input:Parameters<typeof buildStructuredComment>[0]){
 const edits={...input.edits};
 const automatic={...input.automatic};
 const keys=structuredCommentKeys(input.template);
 for(const [numeric,words] of [['VALOR TOTAL','VALOR POR EXTENSO'],['QUANTIDADE','QUANTIDADE POR EXTENSO']]){
  if(keys.includes(numeric)&&keys.includes(words)){
   delete edits[words];
   delete automatic[words];
  }
 }
 if(input.installments?.length){
  delete edits['QUANTIDADE'];
  delete edits['DESCRIÇÃO DAS PARCELAS'];
  delete edits['QUANTIDADE POR EXTENSO'];
  automatic['QUANTIDADE']=String(input.installments.length);
  delete automatic['QUANTIDADE POR EXTENSO'];
 }
 const result=buildStructuredComment({...input,automatic,edits});
 return {...result,text:result.text.replace(/[\r\n\u2028\u2029]+/g,' ').replace(/[\t ]+/g,' ').trim()};
}

/** Históricos complementares dos seis modelos de distrato. Os identificadores
 * entre colchetes pertencem ao UAU e não são campos pendentes do Flowtask. */
export function structuredAccountingHistories(model:string,fields:Record<string,string>){
 if(!['unilateral_with','unilateral_without','refund_with','refund_without','amort_with','amort_without'].includes(model))return [];
 const quadra=(fields['QUADRA']||'').trim(),lote=(fields['LOTE']||'').trim(),loteamento=(fields['LOTEAMENTO']||'').trim().replace(/^LOTEAMENTO\s+/i,'');
 const ready=Boolean(quadra&&lote&&loteamento);
 const suffix='REF. DISTRATO DE VENDA CANCELADA QUADRA '+(quadra||'[QUADRA]')+' LOTE '+(lote||'[LOTE]')+' LOTEAMENTO '+(loteamento||'[LOTEAMENTO]');
 return [
  {model:'HISTÓRICO CONTÁBIL — VALOR DOC.',content:'VALOR DOC. [pgto_NumNF] - [pgto_NomeFornecedor] '+suffix,ready},
  {model:'HISTÓRICO CONTÁBIL — PGTO DOC.',content:'PGTO DOC. [pgto_NumNF] - [pgto_NomeFornecedor] '+suffix,ready}
 ];
}
