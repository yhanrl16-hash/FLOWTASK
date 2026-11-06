import {canonicalCompanyLoteamento,companyKey,findCompanyWork,getCompanyWorks} from '../services/companyWorks';
import {loteamentoKey} from '../services/formCatalog';
import type {FormCatalog} from '../services/formCatalog';
import type {ProcessTask} from '../types';
import {MUNICIPAL_PREFEITURAS} from './municipalTransferFee';

/** Municipal filters, aliases and comments all use the same administrative catalog. */
export const canonicalMunicipalLoteamento=canonicalCompanyLoteamento;

/** Identifica o município somente quando o fornecedor corresponde a uma prefeitura conhecida. */
export function municipalityForSupplier(fornecedor:string,uf:string):string|null{
 const supplierKey=companyKey(fornecedor);
 const ufKey=companyKey(uf);
 const entry=MUNICIPAL_PREFEITURAS.find(row=>
  companyKey(row.nome)===supplierKey&&(!ufKey||companyKey(row.uf)===ufKey));
 if(entry)return entry.cidade;
 // New municipalities may be registered in the centralized company/works catalog.
 const prefix=companyKey('PREFEITURA MUNICIPAL DE')+' ';
 if(!supplierKey.startsWith(prefix))return null;
 const city=supplierKey.slice(prefix.length);
 return getCompanyWorks().find(work=>companyKey(work.city)===city&&(!ufKey||companyKey(work.uf||'')===ufKey))?.city||null;
}
/** Localidade definida na configuração da obra, sem suposições a partir do texto. */
export function municipalityForLoteamento(loteamento:string):string|null{
 const configured=getCompanyWorks();
 const canonical=canonicalCompanyLoteamento(loteamento);
 const sameName=configured.find(row=>loteamentoKey(row.loteamento||'')===loteamentoKey(canonical));
 if(sameName)return sameName.city;
 const match=/\(([^()]*)\)\s*$/.exec(canonical);
 return (findCompanyWork(match?.[1]||canonical,'workCode',configured)?.city)||null;
}
/**
 * Never infer locations from imported tasks or unrelated form options.
 * Only the works configured by the administrator for the selected city appear.
 */
export function municipalityLoteamentos(
 municipio:string,
 _catalog?:Pick<FormCatalog,'options'>,
 _tasks:ReadonlyArray<Pick<ProcessTask,'enterprise'|'loteamento'>>=[],
):string[]{
 const wanted=companyKey(municipio);
 const seen=new Set<string>();
 return getCompanyWorks()
  .filter(row=>companyKey(row.city)===wanted&&Boolean(row.loteamento?.trim()))
  .map(row=>canonicalCompanyLoteamento(row.loteamento||'',row.workCode))
  .filter(name=>{
   const key=loteamentoKey(name);
   if(seen.has(key))return false;
   seen.add(key);
   return true;
  }).sort((a,b)=>a.localeCompare(b,'pt-BR'));
}
/** Historical aliases are accepted only if they map to a registered work/city. */
export function validMunicipalLoteamento(
 loteamento:string,
 municipio:string|null,
 catalog?:Pick<FormCatalog,'options'>,
 tasks:ReadonlyArray<Pick<ProcessTask,'enterprise'|'loteamento'>>=[],
):boolean{
 if(!municipio||!loteamento.trim())return true;
 const canonical=canonicalCompanyLoteamento(loteamento);
 return municipalityLoteamentos(municipio,catalog,tasks).some(name=>loteamentoKey(name)===loteamentoKey(canonical));
}
