import {repairTextEncoding} from './textEncoding';

export type ProcessFieldGroup=
 |'clientName'|'clientId'|'enterprise'|'loteamento'|'property'|'quadra'|'lote'|'company'
 |'companyCode'|'sale'|'key'|'city'|'status'|null;

export type DisplayField={key:string;label:string;value:string};

export const normalizeProcessFieldLabel=(value:string)=>repairTextEncoding(value)
 .trim().normalize('NFD').replace(/[\u0300-\u036f]/g,'')
 .toUpperCase().replace(/[^A-Z0-9]+/g,' ').trim().replace(/\s+/g,' ');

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
 if(/^COD(?:IGO)? EMPRESA ?2?$/.test(n))return 'companyCode';
 if(/^(VENDA|NUMERO DA VENDA|NUMERO VENDA)$/.test(n))return 'sale';
 if(/^CHAVE$/.test(n))return 'key';
 if(/^CIDADE DA (EMPRESA|OBRA)$/.test(n))return 'city';
 if(/^(STATUS DO PROCESSO( DE DISTRATO)?|ETAPA ATUAL)$/.test(n))return 'status';
 return null;
}

/**
 * Relevância operacional para leitura do distrato. A ordem é de apresentação
 * e não altera os valores nem a sequência original do arquivo importado.
 *
 * Rótulos são normalizados para abranger acentos, caixa, pontos e abreviações.
 * Campos não previstos permanecem visíveis ao final em ordem alfabética.
 */
const fieldRelevancePatterns:readonly RegExp[]=[
 /^(NOME DO CLIENTE|NOME CLIENTE|NOME DO TITULAR|NOME TITULAR|TITULAR)$/,
 /^(ID DO CLIENTE|ID CLIENTE|COD CLIENTE|CODIGO CLIENTE)$/,
 /^(CPF CNPJ( DO)? CLIENTE|CPF DO CLIENTE|CNPJ DO CLIENTE|CPF CLIENTE|CNPJ CLIENTE)$/,
 /^(IDENTIFICACAO DO IMOVEL|IDENTIFICADOR|QUADRA E LOTE|QUADRA|LOTE)$/,
 /^(LOTEAMENTO( CADASTRADO)?)$/,
 /^(EMPREENDIMENTO( OBRA)?|OBRA|COD OBRA|CODIGO OBRA)$/,
 /^(EMPRESA|EMPRESA SPE|SPE INCORPORADORA|INCORPORADORA)$/,
 /^(TIPO (DO|DE) DISTRATO|MODALIDADE DO DISTRATO)$/,
 /^(INADIMPLENCIA DESDE|CLIENTE INADIMPLENTE DESDE|DATA DA INADIMPLENCIA)$/,
 /^(VALOR A SER PROVISIONADO|VALOR PROVISIONADO|PROVISIONADO|VALOR DA RESTITUICAO|VALOR A RESTITUIR)$/,
 /^(VALOR DAS CUSTAS|VALOR DE CUSTAS|CUSTAS|CUSTAS CARTORARIAS)$/,
 /^(IPTU( EM ABERTO| PENDENTE| REF| REFERENTE)?|TAXA DE IPTU.*)$/,
 /^(VISTORIA COM FOTO|POSSUI VISTORIA COM FOTO|FOTO DA VISTORIA.*)$/,
 /^(STATUS DA VISTORIA|SITUACAO DA VISTORIA|POSSUI BENFEITORIA|BENFEITORIAS?)$/,
 /^(VENDA|NUMERO DA VENDA|NUMERO VENDA)$/,
 /^CHAVE$/,
 /^(DATA E HORA QUE O ACORDO FOI FEITO|DATA E HORA DO ACORDO|DATA DO ACORDO)$/,
 /^(CNPJ DA EMPRESA|CPF CNPJ DA EMPRESA)$/,
 /^COD(IGO)? EMPRESA ?2?$/,
 /^(CIDADE DA (OBRA|EMPRESA)|MUNICIPIO DA OBRA)$/,
 /^(UF DA (OBRA|EMPRESA)|ESTADO DA OBRA)$/,
 /^(USR CADASTRO|USUARIO CADASTRO|USUARIO DO CADASTRO|CADASTRADO POR)$/,
 /^(CAMINHO DO PROCESSO|CAMINHO DA PASTA|PASTA DO PROCESSO|CAMINHO DO ARQUIVO)$/
];
export function processFieldRelevance(label:string):number{
 const normalized=normalizeProcessFieldLabel(label);
 const index=fieldRelevancePatterns.findIndex(pattern=>pattern.test(normalized));
 return index<0?fieldRelevancePatterns.length:index;
}

const summaryGroups:ProcessFieldGroup[]=['clientName','clientId','enterprise','loteamento','property','quadra','lote','company','status'];

export function getProcessSummaryFallback(fields?:Record<string,string>,labels?:Record<string,string>){
 const grouped=new Map<Exclude<ProcessFieldGroup,null>,string[]>();
 for(const [key,value] of Object.entries(fields||{})){
  const group=processFieldGroup(labels?.[key]||key);
  const clean=repairTextEncoding(value||'').trim();
  if(!group||!clean)continue;
  const values=grouped.get(group)||[];
  if(!values.some(item=>normalizeProcessFieldLabel(item)===normalizeProcessFieldLabel(clean)))values.push(clean);
  grouped.set(group,values);
 }
 return Object.fromEntries([...grouped].map(([group,values])=>[
  group,values.length>1?'Divergência nos dados importados: '+values.join(' | '):values[0]
 ])) as Partial<Record<Exclude<ProcessFieldGroup,null>,string>>;
}

export function getUniqueProcessCustomFields(fields?:Record<string,string>,labels?:Record<string,string>,hideSummaryFields=true):DisplayField[]{
 const grouped=new Map<string,DisplayField & {values:string[]}>();
 for(const [key,rawValue] of Object.entries(fields||{})){
  const label=repairTextEncoding(labels?.[key]||key).trim()||key;
  // Campo aposentado: manter apenas no registro legado, não na interface.
  if(/^(?:SUBLOTE|SUBLOTE ETAPA)$/.test(normalizeProcessFieldLabel(label)))continue;
  const group=processFieldGroup(label);
  if(hideSummaryFields&&group&&summaryGroups.includes(group))continue;
  const value=repairTextEncoding(rawValue||'').trim();
  const identity=group||'label:'+normalizeProcessFieldLabel(label);
  const existing=grouped.get(identity);
  if(!existing){grouped.set(identity,{key,label,value,values:value?[value]:[]});continue;}
  if(value&&!existing.value){existing.key=key;existing.label=label;existing.value=value;}
  if(value&&!existing.values.some(item=>normalizeProcessFieldLabel(item)===normalizeProcessFieldLabel(value)))existing.values.push(value);
 }
 return [...grouped.values()].map(({values,...field})=>({
  ...field,
  value:values.length>1?'Divergência entre campos importados: '+values.join(' | '):(values[0]||field.value)
 })).sort((a,b)=>processFieldRelevance(a.label)-processFieldRelevance(b.label)
   ||normalizeProcessFieldLabel(a.label).localeCompare(normalizeProcessFieldLabel(b.label),'pt-BR'));

}

export function getProcessStatusPresentation(currentStageName?:string,importedStatus?:string){
 const stage=currentStageName?.trim()||'';
 const imported=importedStatus?.trim()||'';
 const conflict=Boolean(stage&&imported&&normalizeProcessFieldLabel(stage)!==normalizeProcessFieldLabel(imported));
 return {
  label:stage||imported||'Não informada',
  conflict,
  importedStatus:conflict?imported:undefined
 };
}
