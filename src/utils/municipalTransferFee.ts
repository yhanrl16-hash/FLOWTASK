import type {ProcessTask} from '../types';
import {parseBRL} from './commentInstallments';

/**
 * Modelo de taxa municipal de troca de titularidade.
 * Gera textos para o comentário público, históricos contábeis 36/24 e
 * basename de arquivo. Somente transforma dados; não realiza pagamentos.
 */
export type MunicipalFeeField =
 | 'fornecedor' | 'uf' | 'descricaoTaxa' | 'ano' | 'valor'
 | 'descricaoInsumo' | 'venda' | 'quadra' | 'lote' | 'loteamento'
 | 'numeroDocumento' | 'dataPagamento' | 'numeroProcessoPagamento';
export type MunicipalFeeValues = Record<MunicipalFeeField,string>;
export type MunicipalFeeOutputId = 'publico' | 'aPagar' | 'pago' | 'arquivo';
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
 {key:'descricaoTaxa',label:'Natureza da taxa',placeholder:'Ex.: TAXA DE TROCA DE TITULARIDADE'},
 {key:'ano',label:'Ano de referência',placeholder:'Ex.: 2026'},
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

const normalize=(s:string)=>(s||'').trim().replace(/\s+/g,' ').toUpperCase();
const removePrefix=(s:string,re:RegExp)=>normalize(s).replace(re,'').trim();

export function defaultMunicipalFeeValues(task?:ProcessTask):MunicipalFeeValues {
 const fields=task?.customFields || {};
 return {
  fornecedor:'',
  uf:'',
  descricaoTaxa:'TAXA DE TROCA DE TITULARIDADE',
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
 return parsed!==null && parsed>0 ? parsed.toLocaleString('pt-BR',{minimumFractionDigits:2,maximumFractionDigits:2}):'';
};
const asFileText=(v:string)=>normalize(v).replace(/[<>:"/\\|?*\u0000-\u001f]/g,'-').replace(/\s+/g,' ').replace(/\.+$/g,'').trim();

export function buildMunicipalFeeOutputs(values:MunicipalFeeValues,suppliers:readonly {nome:string;uf:string}[]=MUNICIPAL_PREFEITURAS):MunicipalFeeOutput[]{
 const fields:Record<MunicipalFeeField,string>={
  ...Object.fromEntries(Object.entries(values).map(([key,value])=>[key,normalize(value)])) as MunicipalFeeValues,
 };
 const money=amounts(values);
 const validYear=/^\d{4}$/.test(fields.ano);
 const validUf=/^[A-Z]{2}$/.test(fields.uf);
 const validDate=validIsoDate(values.dataPagamento);
 const invalid=new Set<MunicipalFeeField>();
 for(const f of MUNICIPAL_FEE_FIELDS){
  if(!fields[f.key])invalid.add(f.key);
 }
 if(!money)invalid.add('valor');
 if(!validYear)invalid.add('ano');
 const prefeitura=suppliers.find(item=>normalize(item.nome)===fields.fornecedor);
 if(!prefeitura)invalid.add('fornecedor');
 const ufRequired=Boolean(prefeitura?.uf);
 if(!fields.uf&&!ufRequired)invalid.delete('uf');
 if((fields.uf&&!validUf)||(ufRequired&&prefeitura!.uf!==fields.uf))invalid.add('uf');
 if(!validDate)invalid.add('dataPagamento');
 if(!DESCRICAO_INSUMO_OPTIONS.includes(fields.descricaoInsumo as typeof DESCRICAO_INSUMO_OPTIONS[number]))invalid.add('descricaoInsumo');
 const text=(key:MunicipalFeeField,alias?:string)=>{
  if(invalid.has(key))return `[${alias||key.toUpperCase()}]`;
  return fields[key];
 };
 const supplier=text('fornecedor','PGTO_NOMEFORNECEDOR');
 const nature=text('descricaoTaxa','NATUREZA DA TAXA');
 const year=text('ano','ANO');
 const quadra=text('quadra','QUADRA');
 const lote=text('lote','LOTE');
 const loteamento=text('loteamento','LOTEAMENTO');
 const cash=money||'[VALOR]';
 const output=(id:MunicipalFeeOutputId,label:string,textValue:string,required:MunicipalFeeField[]):MunicipalFeeOutput=>({
  id,label,text:textValue.toLocaleUpperCase('pt-BR'),
  missing:required.filter(key=>invalid.has(key)),
 });
 const common:MunicipalFeeField[]=['fornecedor','descricaoTaxa','ano','quadra','lote','loteamento'];
 const publico=`PGTO DE ${supplier}${fields.uf||ufRequired?` - ${text('uf','UF')}`:''} REF. - ${nature} ${year} NO VALOR DE R$ ${cash} - DESCRIÇÃO INSUMO: ${text('descricaoInsumo','DESCRIÇÃO INSUMO')} - VENDA Nº ${text('venda','VENDA')} - QUADRA ${quadra} LOTE ${lote} - LOTEAMENTO ${loteamento}.`;
 const hist=`${nature} ${year} - QD ${quadra} LT ${lote} - LOT. ${loteamento}`;
 // Placeholders are literal accounting-system tokens, not form fields to interpolate.
 const payable=`VALOR DOC. [PGTO_NUMNF] - [PGTO_NOMEFORNECEDOR] REF. ${hist}`;
 const paid=`PGTO DOC. [PGTO_NUMNF] - [PGTO_NOMEFORNECEDOR] REF. ${hist}`;
 const fileDate=validDate?values.dataPagamento.split('-').reverse().join('-'):'[DATA DE PAGAMENTO]';
 const fileSupplier=invalid.has('fornecedor')?'[PGTO_NOMEFORNECEDOR]':asFileText(values.fornecedor);
 const fileProcess=invalid.has('numeroProcessoPagamento')?'[PROCESSO DE PAGAMENTO]':asFileText(values.numeroProcessoPagamento);
 const fileName=`${fileDate} ${fileSupplier} PROC ${fileProcess} R$ ${cash} - PGTO`;
 return [
  output('publico','Comentário público',publico,[...common,'uf','valor','descricaoInsumo','venda']),
  output('aPagar','Histórico contábil — A pagar (36)',payable,['descricaoTaxa','ano','quadra','lote','loteamento']),
  output('pago','Histórico contábil — Pago (24)',paid,['descricaoTaxa','ano','quadra','lote','loteamento']),
  output('arquivo','Modelo de renomeação do arquivo',fileName,['dataPagamento','fornecedor','numeroProcessoPagamento','valor']),
 ];
}
