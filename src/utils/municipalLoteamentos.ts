import {COMPANY_WORKS,companyKey} from '../services/companyWorks';
import {getLoteamentoOptions,loteamentoKey} from '../services/formCatalog';
import type {FormCatalog} from '../services/formCatalog';
import type {ProcessTask} from '../types';
import {MUNICIPAL_PREFEITURAS} from './municipalTransferFee';

/** Algumas identificações históricas dos loteamentos usam códigos abreviados. */
const LEGACY_WORK_CODES:Readonly<Record<string,string>>={
 B1:'B1E02',
 G6:'SPE G6',
};

/** Identifica o município somente quando o fornecedor corresponde a uma prefeitura conhecida. */
export function municipalityForSupplier(fornecedor:string,uf:string):string|null{
 const supplierKey=companyKey(fornecedor);
 const ufKey=companyKey(uf);
 const entry=MUNICIPAL_PREFEITURAS.find(row=>
  companyKey(row.nome)===supplierKey && (!ufKey || companyKey(row.uf)===ufKey));
 return entry?.cidade||null;
}

/** Resolve o município de um loteamento por código de obra registrado, sem adivinhações. */
export function municipalityForLoteamento(loteamento:string):string|null{
 const raw=/\(([^()]*)\)\s*$/.exec(loteamento.trim())?.[1]||loteamento;
 const code=companyKey(raw);
 const mapped=LEGACY_WORK_CODES[code]||code;
 return COMPANY_WORKS.find(row=>companyKey(row.workCode)===mapped)?.city||null;
}

/**
 * Somente loteamentos cujo vínculo município↔obra é conhecido.
 * Opções manuais sem código de obra verificável não são atribuídas à cidade.
 */
export function municipalityLoteamentos(
 municipio:string,
 catalog?:Pick<FormCatalog,'options'>,
 tasks:ReadonlyArray<Pick<ProcessTask,'enterprise'|'loteamento'>>=[],
):string[]{
 const options=catalog?getLoteamentoOptions(catalog):getLoteamentoOptions();
 const wanted=companyKey(municipio);
 // Processos carregados podem conter loteamentos válidos ausentes do catálogo.
 // Só incluem opções cuja obra ou sufixo possua vínculo municipal verificável.
 const verifiedTaskLots=tasks.filter(task=>{
  const explicit=municipalityForLoteamento(task.loteamento||'');
  const enterprise=municipalityForLoteamento(task.enterprise||'');
  const city=explicit||enterprise;
  return Boolean(task.loteamento?.trim())&&city!==null&&companyKey(city)===wanted;
 }).map(task=>task.loteamento.trim());
 const seen=new Set<string>();
 const verifiedSet=new Set(verifiedTaskLots.map(loteamentoKey));
 return [...options,...verifiedTaskLots].filter(option=>{
  const explicit=municipalityForLoteamento(option);
  const verifiedFromTask=verifiedSet.has(loteamentoKey(option));
  if(!((explicit!==null&&companyKey(explicit)===wanted)||verifiedFromTask))return false;
  const key=loteamentoKey(option);
  if(seen.has(key))return false;
  seen.add(key);
  return true;
 });
}

/** Um valor importado não pode ser exibido para um município diferente. */
export function validMunicipalLoteamento(
 loteamento:string,
 municipio:string|null,
 catalog?:Pick<FormCatalog,'options'>,
 tasks:ReadonlyArray<Pick<ProcessTask,'enterprise'|'loteamento'>>=[],
):boolean{
 if(!municipio||!loteamento.trim())return true;
 const allowed=municipalityLoteamentos(municipio,catalog,tasks);
 return allowed.some(item=>loteamentoKey(item)===loteamentoKey(loteamento));
}
