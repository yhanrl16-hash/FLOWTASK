import type {ProcessTask} from '../types';
import {parseBRL,moneyExtenso} from './commentInstallments';

/**
 * Modelo de comentários, históricos e arquivo de pagamento.
 * Gera textos para o comentário público, históricos contábeis 36/24 e
 * basename de arquivo. Somente transforma dados; não realiza pagamentos.
 */
export type MunicipalFeeField =
 | 'fornecedor' | 'uf' | 'descricaoTaxa' | 'ano' | 'valor'
 | 'descricaoInsumo' | 'venda' | 'quadra' | 'lote' | 'loteamento'
 | 'numeroDocumento' | 'dataPagamento' | 'numeroProcessoPagamento';
export type MunicipalFeeValues = Record<MunicipalFeeField,string>;
export type MunicipalFeeOutputId = 'publico' | 'aPagar' | 'pago' | 'arquivo';
export const MUNICIPAL_TEMPLATE_CATALOG = [
 {id:'publico',label:'Comentário público'},
 {id:'aPagar',label:'Histórico contábil — A pagar (36)'},
 {id:'pago',label:'Histórico contábil — Pago (24)'},
 {id:'arquivo',label:'Modelo de renomeação do arquivo'},
] as const;


export type MunicipalFeeOutput = {
 id:MunicipalFeeOutputId;
 label:string;
 text:string;
 missing:MunicipalFeeField[];
};

export const MUNICIPAL_PREFEITURAS = [
 {cidade:'PORTO NACIONAL',uf:'TO',codigo:'19371'},
 {cidade:'SORRISO',uf:'MT',codigo:'22499'},
 {cidade:'PALMAS',uf:'TO',codigo:'8702'},
 {cidade:'GURUPI',uf:'TO',codigo:'20036'},
 {cidade:'PORANGATU',uf:'GO',codigo:'22810'},
 {cidade:'ARAPORÃ',uf:'MG',codigo:'37576'},
 {cidade:'ARAGUAÍNA',uf:'TO',codigo:'19464'},
].map(item=>({...item,nome:`PREFEITURA MUNICIPAL DE ${item.cidade}`})) as Array<{cidade:string;uf:string;codigo:string;nome:string}>;

export const DESCRICAO_INSUMO_OPTIONS = ['CLIENTE À REEMBOLSAR', 'DESPESAS DE LOTE EM ESTOQUE', 'NÃO RECUPERÁVEL'] as const;

export const MUNICIPAL_FEE_FIELDS:{
 key:MunicipalFeeField;
 label:string;
 placeholder:string;
 type?:'date';
 help?:string;
}[]=[
 {key:'fornecedor',label:'Fornecedor / cheque nominal',placeholder:'Selecione um fornecedor'},
 {key:'uf',label:'UF (opcional)',placeholder:'Ex.: TO'},
 {key:'descricaoTaxa',label:'Natureza do pagamento',placeholder:'Ex.: IPTU, CUSTAS OU REEMBOLSO'},
 {key:'ano',label:'Ano / período de referência (texto livre)',placeholder:'Ex.: 2024 A 2026 ou EXERCÍCIOS ANTERIORES'},
 {key:'valor',label:'Valor da taxa (R$)',placeholder:'Ex.: 46,10'},
 {key:'descricaoInsumo',label:'Descrição Insumo',placeholder:'Selecione uma categoria'},
 {key:'venda',label:'Número da venda',placeholder:'Ex.: 3810'},
 {key:'quadra',label:'Quadra',placeholder:'Ex.: 16'},
 {key:'lote',label:'Lote',placeholder:'Ex.: 04'},
 {key:'loteamento',label:'Loteamento / identificação',placeholder:'Ex.: CAMPO BELLO (ICONE)'},
 {key:'numeroDocumento',label:'Documento / NF (PGTO_NUMNF)',placeholder:'Número do documento ou NF'},
 {key:'dataPagamento',label:'Data de pagamento',placeholder:'Data de pagamento',type:'date'},
 {key:'numeroProcessoPagamento',label:'Nº do processo de pagamento',placeholder:'Ex.: 6412'},
];

export const MUNICIPAL_TEMPLATE_VARIABLES=[
 {key:'TEXTO_PADRAO',label:'Texto original gerado'},
 {key:'VALOR_FORMATADO',label:'Valor em reais'},
 {key:'VALOR_POR_EXTENSO',label:'Valor por extenso'},
 {key:'DATA_FORMATADA',label:'Data em DD-MM-AAAA'},
 {key:'PGTO_NUMNF',label:'Marcador contábil — número do documento'},
 {key:'PGTO_NOMEFORNECEDOR',label:'Marcador contábil — fornecedor'},
 ...MUNICIPAL_FEE_FIELDS.map(item=>({key:item.key,label:item.label})),
] as const;

const normalize=(s:string)=>(s||'').trim().replace(/\s+/g,' ').toUpperCase();
const removePrefix=(s:string,re:RegExp)=>normalize(s).replace(re,'').trim();

export function defaultMunicipalFeeValues(task?:ProcessTask):MunicipalFeeValues {
 const fields=task?.customFields || {};
 return {
  fornecedor:task?.clientName?.trim()||'',
  uf:'',
  descricaoTaxa:'',
  ano:String(new Date().getFullYear()),
  valor:'',
  descricaoInsumo:'',
  venda:fields['Venda']||fields['Nº Venda']||fields['Nº da venda']||'',
  quadra:removePrefix(task?.quadra||'',/^(?:QD\.?|QUADRA)\s*/),
  lote:removePrefix(task?.lote||'',/^(?:LT\.?|LOTE)\s*/),
  loteamento:removePrefix(task?.loteamento||task?.enterprise||'',/^(?:LOTEAMENTO|LOT\.)\s*/),
  numeroDocumento:'',
  dataPagamento:'',
  numeroProcessoPagamento:'',
 };
}

function validIsoDate(value:string):boolean{
 const match=/^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
 if(!match)return false;
 const year=Number(match[1]),month=Number(match[2]),day=Number(match[3]);
 const date=new Date(Date.UTC(year,month-1,day));
 return date.getUTCFullYear()===year&&date.getUTCMonth()+1===month&&date.getUTCDate()===day;
}

const amounts=(values:MunicipalFeeValues)=>{
 const parsed=parseBRL(values.valor);
 return parsed!==null && parsed>=0 ? parsed.toLocaleString('pt-BR',{minimumFractionDigits:2,maximumFractionDigits:2}):'';
};
const asFileText=(v:string)=>normalize(v).replace(/[<>:"/\\|?*\u0000-\u001f]/g,'-').replace(/\s+/g,' ').replace(/\.+$/g,'').trim();

/** Modelo customizado mantém marcadores literais de importação contábil. */
export function renderMunicipalFeeTemplate(template:string,original:string,values:MunicipalFeeValues):string {
 const amount=parseBRL(values.valor);
 const validAmount=amount!==null && Number.isFinite(amount) && amount>=0;
 const formattedAmount=validAmount?amount.toLocaleString('pt-BR',{minimumFractionDigits:2,maximumFractionDigits:2}):'';
 const date=validIsoDate(values.dataPagamento)?values.dataPagamento.split('-').reverse().join('-'):'';
 const variables:Record<string,string>={
  TEXTO_PADRAO:original,
  VALOR_FORMATADO:formattedAmount,
  VALOR_POR_EXTENSO:validAmount?moneyExtenso(amount).toUpperCase():'',
  DATA_FORMATADA:date,
  ...Object.fromEntries(MUNICIPAL_FEE_FIELDS.map(field=>[field.key,values[field.key]?.trim()||''])),
 };
 // Tokens do sistema contábil não são variáveis do formulário e devem permanecer literais.
 return template.replace(/\[([^\]\n]+)\]/g,(literal,key:string)=>{
  const name=key.trim();
  if(name==='PGTO_NUMNF'||name==='PGTO_NOMEFORNECEDOR')return literal;
  const value=variables[name];
  return value!==undefined && value!==''?value:literal;
 }).toLocaleUpperCase('pt-BR');
}

export function buildMunicipalFeeOutputs(values:MunicipalFeeValues,suppliers:readonly {nome:string;uf:string}[]=MUNICIPAL_PREFEITURAS,customTemplates:Record<string,string>={}):MunicipalFeeOutput[]{
 const fields:Record<MunicipalFeeField,string>={
  ...Object.fromEntries(Object.entries(values).map(([key,value])=>[key,normalize(value)])) as MunicipalFeeValues,
 };
 const money=amounts(values);
 const validUf=/^[A-Z]{2}$/.test(fields.uf);
 const validDate=validIsoDate(values.dataPagamento);
 const invalid=new Set<MunicipalFeeField>();
 for(const f of MUNICIPAL_FEE_FIELDS){
  if(!fields[f.key])invalid.add(f.key);
 }
 if(!money)invalid.add('valor');
 const prefeitura=suppliers.find(item=>normalize(item.nome)===fields.fornecedor);
 if(!prefeitura)invalid.add('fornecedor');
 const ufRequired=Boolean(prefeitura?.uf);
 if(!fields.uf&&!ufRequired)invalid.delete('uf');
 if((fields.uf&&!validUf)||(ufRequired&&prefeitura!.uf!==fields.uf))invalid.add('uf');
 if(!validDate)invalid.add('dataPagamento');
 if(!DESCRICAO_INSUMO_OPTIONS.includes(fields.descricaoInsumo as typeof DESCRICAO_INSUMO_OPTIONS[number]))invalid.add('descricaoInsumo');
 const text=(key:MunicipalFeeField)=>invalid.has(key)?'':fields[key];
 const supplier=text('fornecedor'),nature=text('descricaoTaxa'),year=text('ano');
 const property=[text('quadra')&&`QUADRA ${text('quadra')}`,text('lote')&&`LOTE ${text('lote')}`].filter(Boolean).join(' ');
 const reference=[nature,year].filter(Boolean).join(' ');
 const head=[supplier&&`PGTO DE ${supplier}${text('uf')?` - ${text('uf')}`:''}`,reference&&`REF. - ${reference}`,money&&`NO VALOR DE R$ ${money}`].filter(Boolean).join(' ');
 const details=[text('descricaoInsumo')&&`DESCRIÇÃO INSUMO: ${text('descricaoInsumo')}`,text('venda')&&`VENDA Nº ${text('venda')}`,property,text('loteamento')&&`LOTEAMENTO ${text('loteamento')}`].filter(Boolean);
 const hasData=MUNICIPAL_FEE_FIELDS.some(field=>!['ano','uf'].includes(field.key)&&Boolean(fields[field.key]));
 const publico=[head,...details].filter(Boolean).join(' - ');
 const hist=[reference,[text('quadra')&&`QD ${text('quadra')}`,text('lote')&&`LT ${text('lote')}`].filter(Boolean).join(' '),text('loteamento')&&`LOT. ${text('loteamento')}`].filter(Boolean).join(' - ');
 // These are literal accounting-system tokens, not missing form values.
 const payable=`VALOR DOC. [PGTO_NUMNF] - [PGTO_NOMEFORNECEDOR]${hist?` REF. ${hist}`:''}`;
 const paid=`PGTO DOC. [PGTO_NUMNF] - [PGTO_NOMEFORNECEDOR]${hist?` REF. ${hist}`:''}`;
 const fileParts=[validDate?values.dataPagamento.split('-').reverse().join('-'):'',supplier?asFileText(supplier):'',text('numeroProcessoPagamento')?`PROC ${asFileText(text('numeroProcessoPagamento'))}`:'',money?`R$ ${money}`:''].filter(Boolean);
 const output=(id:MunicipalFeeOutputId,label:string,value:string,used:MunicipalFeeField[]):MunicipalFeeOutput=>({
  id,label,text:hasData?(customTemplates[id]?.trim()?renderMunicipalFeeTemplate(customTemplates[id],value.toLocaleUpperCase('pt-BR'),values):value.toLocaleUpperCase('pt-BR')):'',
  missing:used.filter(key=>Boolean(fields[key])&&invalid.has(key)),
 });
 return [
  output('publico','Comentário público',publico?publico+'.':'',['fornecedor','descricaoTaxa','ano','quadra','lote','loteamento','uf','valor','descricaoInsumo','venda']),
  output('aPagar','Histórico contábil — A pagar (36)',payable,['descricaoTaxa','ano','quadra','lote','loteamento']),
  output('pago','Histórico contábil — Pago (24)',paid,['descricaoTaxa','ano','quadra','lote','loteamento']),
  output('arquivo','Modelo de renomeação do arquivo',fileParts.length?fileParts.join(' ')+' - PGTO':'',['dataPagamento','fornecedor','numeroProcessoPagamento','valor']),
 ];
}
