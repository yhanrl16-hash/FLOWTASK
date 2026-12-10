import {companyKey,type CompanyWork} from '../services/companyWorks';

/** Preserve the financial company IDs; a legal name can identify several branches. */
export function companyInformationFor(name:string,catalog:readonly CompanyWork[]):CompanyWork[]{
 const key=companyKey(name);
 return key?catalog.filter(row=>companyKey(row.company)===key):[];
}
export function formatCompanyCnpj(value:string):string{
 const digits=value.replace(/\D/g,'');
 return digits.length===14?digits.replace(/^(\d{2})(\d{3})(\d{3})(\d{4})(\d{2})$/,'$1.$2.$3/$4-$5'):value||'Não cadastrado';
}
export function companyInformationSearchValues(row:CompanyWork):string[]{
 return [row.company,row.workCode,row.officialWorkCode||'',row.companyCode,row.cnpj,formatCompanyCnpj(row.cnpj),row.city,row.uf||'',row.loteamento||'',row.workName||''];
}
export function responsibilityPreviewTitle(current:string,editing:boolean,target:string,people:readonly {id:string;name:string}[]):string{
 if(!editing)return current;
 return people.find(person=>person.id===target)?.name||(target?current:'Sem responsável');
}
