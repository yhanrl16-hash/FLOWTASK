import {repairTextEncoding} from './textEncoding';

export type ProcessFieldGroup=
 |'clientName'|'clientId'|'enterprise'|'loteamento'|'property'|'quadra'|'lote'|'company'
 |'companyCode'|'sale'|'key'|'city'|null;

export type DisplayField={key:string;label:string;value:string};

export const normalizeProcessFieldLabel=(value:string)=>repairTextEncoding(value)
 .trim().normalize('NFD').replace(/[\\u0300-\\u036f]/g,'')
 .toUpperCase().replace(/[^A-Z0-9]+/g,' ').trim().replace(/\\s+/g,' ');

export function processFieldGroup(label:string):ProcessFieldGroup{
 const n=normalizeProcessFieldLabel(label);
 if(/^(NOME DO CLIENTE|NOME CLIENTE|NOME DO TITULAR|NOME TITULAR|TITULAR)$/.test(n))return 'clientName';
 if(/^(ID DO CLIENTE|ID CLIENTE|COD CLIENTE|CODIGO CLIENTE|COD CLIENTE)$/.test(n))return 'clientId';
 if(/^(EMPREENDIMENTO OBRA|EMPREENDIMENTO|OBRA|COD OBRA|CODIGO OBRA)$/.test(n))return 'enterprise';
 if(/^LOTEAMENTO( CADASTRADO)?$/.test(n))return 'loteamento';
 if(/^(IDENTIFICACAO DO IMOVEL|IDENTIFICADOR|QUADRA E LOTE)$/.test(n))return 'property';
 if(n==='QUADRA')return 'quadra';
 if(n==='LOTE')return 'lote';
 if(/^(EMPRESA|EMPRESA SPE|SPE INCORPORADORA|INCORPORADORA)$/.test(n))return 'company';
 if(/^COD(?:IGO)? EMPRESA(?: 2)?$/.test(n))return 'companyCode';
 if(/^(VENDA|NUMERO DA VENDA|NUMERO VENDA)$/.test(n))return 'sale';
 if(/^CHAVE$/.test(n))return 'key';
 if(/^CIDADE DA (EMPRESA|OBRA)$/.test(n))return 'city';
 return null;
}

const summaryGroups:ProcessFieldGroup[]=['clientName','clientId','enterprise','loteamento','property','quadra','lote','company'];

export function getProcessSummaryFallback(fields?:Record<string,string>,labels?:Record<string,string>){
 const result:Partial<Record<Exclude<ProcessFieldGroup,null>,string>>={};
 for(const [key,value] of Object.entries(fields||{})){
  const group=processFieldGroup(labels?.[key]||key);
  if(!group||!value?.trim()||result[group])continue;
  result[group]=repairTextEncoding(value).trim();
 }
 return result;
}

export function getUniqueProcessCustomFields(fields?:Record<string,string>,labels?:Record<string,string>):DisplayField[]{
 const grouped=new Map<string,DisplayField & {values:string[]}>();
 for(const [key,rawValue] of Object.entries(fields||{})){
  const label=repairTextEncoding(labels?.[key]||key).trim()||key;
  const group=processFieldGroup(label);
  if(group&&summaryGroups.includes(group))continue;
  const value=repairTextEncoding(rawValue||'').trim();
  const identity=group||'label:'+normalizeProcessFieldLabel(label);
  const existing=grouped.get(identity);
  if(!existing){grouped.set(identity,{key,label,value,values:value?[value]:[]});continue;}
  if(value&&!existing.values.some(item=>normalizeProcessFieldLabel(item)===normalizeProcessFieldLabel(value)))existing.values.push(value);
 }
 return [...grouped.values()].map(({values,...field})=>({
  ...field,
  value:values.length>1?'Divergência entre campos importados: '+values.join(' | '):(values[0]||field.value)
 }));
}
