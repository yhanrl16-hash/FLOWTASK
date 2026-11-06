import {COMPANY_WORKS,companyKey} from '../services/companyWorks';
import {DEFAULT_LOTEAMENTOS,getLoteamentoOptions,loteamentoKey} from '../services/formCatalog';
import type {FormCatalog} from '../services/formCatalog';
import type {ProcessTask} from '../types';
import {MUNICIPAL_PREFEITURAS} from './municipalTransferFee';

/** Algumas identificações históricas dos loteamentos usam códigos abreviados. */
const LEGACY_WORK_CODES:Readonly<Record<string,string>>={
 B1:'B1E02',
 G6:'SPE G6',
};
const codeKey=(raw:string)=>LEGACY_WORK_CODES[companyKey(raw)]||companyKey(raw);
const stripPrefix=(raw:string)=>raw.trim().replace(/^(?:(?:LOTEAMENTO|LOT\.)\s+)+/gi,'').trim().replace(/\s+/g,' ');
const splitCode=(raw:string)=>{
 const cleaned=stripPrefix(raw);
 const match=/^(.*?)\s*\(([^()]*)\)\s*$/.exec(cleaned);
 return {name:(match?.[1]||cleaned).trim(),code:(match?.[2]||'').trim()};
};

/**
 * Padroniza o nome somente na lista e na saída dos comentários, sem modificar
 * os valores persistidos nos processos. Prefere "LAGUNA II (ITAGY)"
 * a "LOTEAMENTO LAGUNA II", inclusive ao ler cadastros históricos.
 */
export function canonicalMunicipalLoteamento(value:string,enterprise=''):string{
 const original=stripPrefix(value);
 if(!original)return '';
 const input=splitCode(original);
 const exact=DEFAULT_LOTEAMENTOS.find(option=>loteamentoKey(option)===loteamentoKey(original));
 if(exact)return exact;
 const sameName=DEFAULT_LOTEAMENTOS.filter(option=>
  loteamentoKey(splitCode(option).name)===loteamentoKey(input.name));
 // O nome da obra só identifica o código se não houver código explícito conflitante.
 if(input.code){
  const identified=sameName.find(option=>
   codeKey(splitCode(option).code)===codeKey(input.code));
  return identified||original;
 }
 if(sameName.length===1)return sameName[0];
 if(sameName.length>1 && enterprise){
  const identified=sameName.find(option=>
   codeKey(splitCode(option).code)===codeKey(enterprise));
  if(identified)return identified;
 }
 // Itens sem código oficial mantêm seu nome, mas sem prefixos redundantes.
 return original;
}

/** Identifica o município somente quando o fornecedor corresponde a uma prefeitura conhecida. */
export function municipalityForSupplier(fornecedor:string,uf:string):string|null{
 const supplierKey=companyKey(fornecedor);
 const ufKey=companyKey(uf);
 const entry=MUNICIPAL_PREFEITURAS.find(row=>
  companyKey(row.nome)===supplierKey && (!ufKey || companyKey(row.uf)===ufKey));
 return entry?.cidade||null;
}

/** Resolve o município por código oficial, nunca só por proximidade de palavras. */
export function municipalityForLoteamento(loteamento:string):string|null{
 const canonical=canonicalMunicipalLoteamento(loteamento);
 const {code}=splitCode(canonical);
 const mapped=codeKey(code||canonical);
 return COMPANY_WORKS.find(row=>companyKey(row.workCode)===mapped)?.city||null;
}

/**
 * Usa a descrição canônica do cadastro, eliminando variantes importadas
 * com/sem prefixo "LOTEAMENTO" e com/sem código quando únicas.
 */
export function municipalityLoteamentos(
 municipio:string,
 catalog?:Pick<FormCatalog,'options'>,
 tasks:ReadonlyArray<Pick<ProcessTask,'enterprise'|'loteamento'>>=[],
):string[]{
 const options=catalog?getLoteamentoOptions(catalog):getLoteamentoOptions();
 const wanted=companyKey(municipio);
 // Os itens oficiais vêm primeiro, evitando que versões antigas do processo
 // substituam a grafia oficial e seu código da obra.
 const verifiedTaskLots=tasks.flatMap(task=>{
  const canonical=canonicalMunicipalLoteamento(task.loteamento||'',task.enterprise||'');
  if(!canonical)return [];
  const explicit=municipalityForLoteamento(canonical);
  const enterprise=municipalityForLoteamento(task.enterprise||'');
  const city=explicit||enterprise;
  return city!==null&&companyKey(city)===wanted?[canonical]:[];
 });
 const verifiedSet=new Set(verifiedTaskLots.map(loteamentoKey));
 const seen=new Set<string>();
 return [...options,...verifiedTaskLots].map(item=>canonicalMunicipalLoteamento(item)).filter(option=>{
  const city=municipalityForLoteamento(option);
  if(!((city!==null&&companyKey(city)===wanted)||verifiedSet.has(loteamentoKey(option))))return false;
  const key=loteamentoKey(option);
  if(seen.has(key))return false;
  seen.add(key);
  return true;
 });
}

/** Aceita um apelido antigo somente quando corresponde a um nome canônico permitido. */
export function validMunicipalLoteamento(
 loteamento:string,
 municipio:string|null,
 catalog?:Pick<FormCatalog,'options'>,
 tasks:ReadonlyArray<Pick<ProcessTask,'enterprise'|'loteamento'>>=[],
):boolean{
 if(!municipio||!loteamento.trim())return true;
 const allowed=municipalityLoteamentos(municipio,catalog,tasks);
 const key=loteamentoKey(canonicalMunicipalLoteamento(loteamento));
 return allowed.some(item=>loteamentoKey(item)===key);
}
