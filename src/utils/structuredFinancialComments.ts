import {GENERATOR_FINANCIAL_MODEL_IDS,generatorModelDefault} from './generatorCommentCatalog';
import {renderFinancialComment,moneyWords} from './financialCommentTemplates';
import {integerExtenso,parseBRL} from './commentInstallments';

export type StructuredInstallment={id:string;dueDate:string;amount:string};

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
 const mapped=new Set(STRUCTURED_FIELD_GROUPS.flatMap(group=>[...group.keys]));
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
     (Object.hasOwn(edits,'VALOR TOTAL')||!values['VALOR POR EXTENSO'].trim()))
    values['VALOR POR EXTENSO']=moneyWords(parsed);
  }
 }
 if(keys.includes('QUANTIDADE')&&values['QUANTIDADE'].trim()){
  const count=Number(values['QUANTIDADE']);
  if(!Number.isSafeInteger(count)||count<1||count>999){
   issues.push('Quantidade inválida: informe um número inteiro positivo de parcelas.');
  }else if(!Object.hasOwn(edits,'QUANTIDADE POR EXTENSO')&&
    (Object.hasOwn(edits,'QUANTIDADE')||!values['QUANTIDADE POR EXTENSO'].trim())){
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
    'Parc. '+(index+1)+': '+cleanDate(row.dueDate)+' de '+money(parseBRL(row.amount)!)).join(' - ');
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
  else if(!/^\\d{2}\\/\\d{2}\\/\\d{4}$/.test(values.paymentDate))
   issues.push('Data de pagamento inválida: informe uma data no calendário.');
 }
 const result=renderFinancialComment(template,values);
 return {text:result.text,fields:values,missing:result.missing,issues};
}
