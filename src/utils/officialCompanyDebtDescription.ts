import type {AnnualRevenue,ProcessTask} from '../types';
import {administrativeChargeSummary} from './administrativeCharges';
import {classifyMunicipalRevenue,MUNICIPAL_REVENUE_COLUMNS,revenueShareDisplay} from './iptuRevenueMatrix';
import {isOutsideClientResponsibility,revenueYear} from './revenueResponsibility';

const upper=(value:string|undefined)=>value?.trim().toLocaleUpperCase('pt-BR')||'';
const positive=(value:unknown):value is number=>typeof value==='number'&&Number.isFinite(value)&&Math.round(value*100)>0;
const labels=new Map(MUNICIPAL_REVENUE_COLUMNS.map(({kind,label})=>[kind,label]));

/** Mesma compactação dos exercícios usada no comentário oficial, sem preencher lacunas. */
export function formatTaxReferences(references:ReadonlySet<string>):string{
 const years=new Set<number>();
 const other:string[]=[];
 for(const reference of references){
  if(/^\d{4}(?:\s*[,;]\s*\d{4})*$/.test(reference)){
   for(const year of reference.split(/[,;]/))years.add(Number(year));
  }else other.push(reference);
 }
 const intervals:Array<{start:number;end:number}>=[];
 for(const year of [...years].sort((a,b)=>a-b)){
  const last=intervals.at(-1);
  if(last&&year===last.end+1)last.end=year;
  else intervals.push({start:year,end:year});
 }
 return [...intervals.map(({start,end})=>start===end?String(start):`${start} A ${end}`),...other].sort().join(', ');
}

type Periods=Map<string,Set<string>>;
function addRevenue(group:Periods,item:AnnualRevenue,fallbackYear?:number){
 const kind=classifyMunicipalRevenue(item);
 const name=kind?labels.get(kind)||'':upper(item.description);
 // A referência explícita prevalece; o exercício canônico só completa uma linha sem período.
 const year=revenueYear(item)??fallbackYear;
 const period=upper(item.period).replace(/^(?:REF\.?\s+|DE\s+)+/,'')||(year===undefined?'':String(year));
 if(!name)return;
 const refs=group.get(name)??new Set<string>();
 if(period)refs.add(period);
 group.set(name,refs);
}
const render=(group:Periods)=>[...group].map(([name,periods])=>name+(periods.size?' ('+formatTaxReferences(periods)+')':'')).join('; ');

/** Usa a classificação tributária já calculada. As linhas não contêm valores,
 * não modificam a ficha e não participam de qualquer total ou abatimento. */
export function companyDebtDescriptionLines(task:Pick<ProcessTask,'adminCancellationData'>):string[]{
 const admin=task.adminCancellationData;
 if(!admin)return [];
 const fiscal=administrativeChargeSummary(admin).iptu;
 const company:Periods=new Map(),shared:Periods=new Map();
 for(const [index,item] of fiscal.itemResults.entries()){
  if(item.isCost||item.future||!positive(item.totalAmount)||!positive(item.companyAmount))continue;
  const classification=revenueShareDisplay(item);
  if(classification!=='company'&&classification!=='split')continue;
  const source=admin.iptuRevenueItems?.[index];
  if(source&&(!item.responsibilityConfirmed?isOutsideClientResponsibility(source,admin.saleDate):true))addRevenue(classification==='company'?company:shared,source,item.responsibilityConfirmed?item.year:undefined);
 }
 // Base anual legada sem linhas: somente quando a divisão foi efetivamente calculada.
 if(!fiscal.itemResults.some(item=>!item.isCost)&&positive(admin.iptuBaseValue)&&
    fiscal.responsibilityConfirmed&&positive(fiscal.companyAmount)){
  addRevenue(positive(fiscal.clientAmount)?shared:company,{id:'annual-base',description:'IPTU',costTypeId:'iptu',period:admin.iptuYearsDescription||'',amount:admin.iptuBaseValue},fiscal.year);
 }
 // Receitas avulsas anteriores ou do exercício da venda já não são do cliente.
 for(const item of admin.additionalRevenues||[]){
  if(positive(item.amount)&&isOutsideClientResponsibility(item,admin.saleDate))addRevenue(company,item);
 }
 return [
  company.size?'DÉBITOS DE RESPONSABILIDADE DA EMPRESA (INFORMATIVO, SEM ABATIMENTO): '+render(company):'',
  shared.size?'DÉBITOS COMPARTILHADOS — PARTE DA EMPRESA (INFORMATIVO, SEM ABATIMENTO): '+render(shared):'',
 ].filter(Boolean);
}

/** Complementa modelos automáticos/configurados sem repetir o bloco já gerado.
 * Não usar em comentários manuais ou registros históricos publicados. */
export function withCompanyDebtDescription(task:Pick<ProcessTask,'adminCancellationData'>,text:string):string{
 if(!text.trim())return text;
 const existing=new Set(text.split(/\r?\n/).map(line=>line.trim()));
 const missing=companyDebtDescriptionLines(task).filter(line=>!existing.has(line));
 return missing.length?text.trimEnd()+'\n\n'+missing.join('\n'):text;
}
