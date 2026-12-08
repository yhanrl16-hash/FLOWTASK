import type {ProcessTask} from '../types';
import {companyKey,findCompanyWork,findCompanyWorkByLoteamento,getCompanyWorks,isCommissionWork,type CompanyWork} from '../services/companyWorks';

/** Somente leitura: conflitos não autorizam atribuir a SPE de outra obra. */
type ProcessIdentity=Pick<ProcessTask,'id'|'processNumber'|'enterprise'|'companySpe'|'loteamento'> &
 Partial<Pick<ProcessTask,'customFields'>>;
export type CompanyAuditStatus='conforme'|'divergente'|'incompleto'|'sem_referencia';
export type CompanyWorkAuditRow={
 task:ProcessIdentity;
 status:CompanyAuditStatus;
 workCode:string;
 configured?:CompanyWork;
 issues:string[];
};
const norm=(value:unknown)=>companyKey(String(value||''));
const explicit=(value:unknown)=>String(value||'').trim();
const source=(task:ProcessIdentity,name:string)=>explicit(task.customFields?.[name]);
const unique=(items:string[])=>[...new Set(items.filter(Boolean).map(norm))];
const same=(value:string,expected:string)=>norm(value)===norm(expected);

/** Requer chave de obra inequívoca: nomes parecidos não são identidade. */
export function auditProcessCompanyWork(
 task:ProcessIdentity,works:readonly CompanyWork[]=getCompanyWorks(),
):CompanyWorkAuditRow{
 const issues:string[]=[];
 const codeSources=[
  ['Obra do processo',explicit(task.enterprise)],
  ['Obra importada',source(task,'Obra')],
  ['Código da obra importado',source(task,'Cód. obra')],
 ];
 const codes=codeSources.filter(([,value])=>Boolean(value));
 const located=codes.map(([field,value])=>({field,value,work:findCompanyWork(value,'workCode',works)||findCompanyWorkByLoteamento(value,works)}));
 const verified=located.filter((item):item is typeof item&{work:CompanyWork}=>Boolean(item.work));
 const identities=unique(verified.map(item=>item.work.workCode));
 if(identities.length>1)issues.push('Divergência entre os códigos de obra do cadastro e da importação.');
 const unrecognized=located.filter(item=>!item.work);
 if(unrecognized.length)issues.push('Código ou identificação de obra sem correspondência inequívoca no catálogo: '+
   unrecognized.map(item=>item.field+' = '+item.value).join(' | ')+'.');
 const lotWork=findCompanyWorkByLoteamento(explicit(task.loteamento),works);
 const byCode=identities.length===1&&!unrecognized.length?verified[0]?.work:undefined;
 const configured=byCode&&isCommissionWork(byCode)?byCode:lotWork||byCode;
 if(!(configured&&isCommissionWork(configured))&&lotWork&&identities.some(code=>code!==norm(lotWork.workCode)))
  issues.push('O loteamento cadastrado pertence a outra obra do catálogo.');
 const officialCompany=explicit(task.companySpe);
 const importedCompany=source(task,'Empresa');
 const importedCode=source(task,'Cód. empresa')||source(task,'Cód. empresa2');
 const importedCnpj=source(task,'CNPJ da empresa').replace(/\D/g,'');
 const importedCity=source(task,'Cidade da obra')||source(task,'Cidade da empresa');
 const importedUF=source(task,'UF da obra');
 const importedLot=source(task,'Loteamento cadastrado');
 const lot=explicit(task.loteamento);
 if(configured){
  if(officialCompany&&!same(officialCompany,configured.company))
   issues.push('SPE do processo ('+officialCompany+') difere da empresa configurada para a obra ('+configured.company+').');
  if(importedCompany&&!same(importedCompany,configured.company))
   issues.push('Empresa importada ('+importedCompany+') difere da empresa configurada ('+configured.company+').');
  if(importedCode&&configured.companyCode&&norm(importedCode)!==norm(configured.companyCode))
   issues.push('Código da empresa importado ('+importedCode+') difere do catálogo ('+configured.companyCode+').');
  if(importedCnpj&&importedCnpj!==configured.cnpj.replace(/\D/g,''))
   issues.push('CNPJ da empresa importado diverge do cadastro configurado.');
  if(importedCity&&!same(importedCity,configured.city))
   issues.push('Cidade da obra importada difere do cadastro configurado.');
  if(importedUF&&!same(importedUF,configured.uf||''))
   issues.push('UF da obra importada difere do cadastro configurado.');
  // Nomes incompletos podem ser legítimos. Só acusar erro se ambos são nomes
  // exatos de obras diferentes do próprio catálogo.
  const catalogLots=[lot,importedLot].filter(Boolean).map(value=>findCompanyWorkByLoteamento(value,works));
  if(!isCommissionWork(configured)&&catalogLots.some(row=>row&&norm(row.workCode)!==norm(configured.workCode)))
   issues.push('Loteamento informado pertence a outra obra registrada nas configurações.');
 }
 let status:CompanyAuditStatus;
 if(issues.length)status='divergente';
 else if(!configured)status='sem_referencia';
 else if(!officialCompany)status='incompleto';
 else status='conforme';
 if(!configured&&!issues.length)issues.push('Sem obra cadastrada identificada de forma inequívoca para validar a empresa.');
 if(configured&&!officialCompany&&!issues.length)issues.push('Empresa/SPE ainda não confirmada no cadastro do processo.');
 return {task,status,workCode:configured?.workCode||explicit(task.enterprise)||source(task,'Cód. obra')||'',configured,issues};
}

/** Sem alterações nos dados; agrega conflitos inclusive entre processos da mesma obra. */
export function auditCompanyWorkProcesses(
 tasks:readonly ProcessIdentity[],works:readonly CompanyWork[]=getCompanyWorks(),
):CompanyWorkAuditRow[]{
 const rows=tasks.map(task=>auditProcessCompanyWork(task,works));
 const byWork=new Map<string,CompanyWorkAuditRow[]>();
 for(const row of rows){
  if(!row.configured)continue;
  const key=norm(row.configured.workCode);
  byWork.set(key,[...(byWork.get(key)||[]),row]);
 }
 for(const group of byWork.values()){
  const companies=unique(group.map(row=>explicit(row.task.companySpe)));
  if(companies.length<2)continue;
  for(const row of group){
   if(!row.issues.some(issue=>issue.startsWith('Mesma obra com SPEs diferentes'))){
    row.issues.push('Mesma obra com SPEs diferentes entre processos; verificar individualmente os registros.');
    row.status='divergente';
   }
  }
 }
 return rows;
}

/** Validação de gravação: impedir apenas NOVO vínculo explicitamente
 * incompatível. Legados antigos não são corrigidos por edição de outro campo.
 */
export function invalidNewCompanyWorkLink(
 draft:Pick<ProcessTask,'enterprise'|'companySpe'|'loteamento'> & Partial<Pick<ProcessTask,'customFields'>>, 
 previous?:Pick<ProcessTask,'enterprise'|'companySpe'|'loteamento'>,
 works:readonly CompanyWork[]=getCompanyWorks(),
):string|null{
 if(previous&&same(draft.enterprise,previous.enterprise)&&same(draft.companySpe,previous.companySpe)&&
  same(draft.loteamento,previous.loteamento))return null;
 const checked=auditProcessCompanyWork({id:'draft',processNumber:'draft',...draft},works);
 if(checked.status==='divergente')
  return 'Empresa/obra incompatíveis com as configurações: '+checked.issues.join(' ')+' Corrija manualmente antes de salvar; nenhuma SPE será atribuída automaticamente.';
 return null;
}
