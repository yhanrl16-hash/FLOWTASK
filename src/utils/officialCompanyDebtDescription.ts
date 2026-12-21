import type {AnnualRevenue,ProcessTask} from '../types';
import {administrativeChargeSummary} from './administrativeCharges';
import {classifyMunicipalRevenue,MUNICIPAL_REVENUE_COLUMNS,revenueShareDisplay} from './iptuRevenueMatrix';
import {isOutsideClientResponsibility,normalizeSaleDate,revenueYear} from './revenueResponsibility';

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
const revenueName=(item:AnnualRevenue)=>{const kind=classifyMunicipalRevenue(item);return kind?labels.get(kind)||'':upper(item.description);};
function addPeriod(group:Periods,name:string,value:string|undefined){
 const period=upper(value).replace(/^(?:REF\.?\s+|DE\s+)+/,'');
 if(!name)return;
 const refs=group.get(name)??new Set<string>();
 if(period)refs.add(period);
 group.set(name,refs);
}
function addRevenue(group:Periods,item:AnnualRevenue,fallbackYear?:number){
 const year=revenueYear(item)??fallbackYear;
 // O exercício explícito da linha prevalece sobre descrições agregadas antigas.
 const period=year===undefined?item.period:String(year);
 addPeriod(group,revenueName(item),period);
}
const render=(group:Periods,responsibility?:'CLIENTE'|'EMPRESA')=>[...group].map(([name,periods])=>
 'DÉBITOS DE '+name+(periods.size?' REF. '+formatTaxReferences(periods):'')+(responsibility?' ('+responsibility+')':''));

/** Somente descrição; a mesma receita compartilhada pode constar nos dois
 * grupos. Nunca agregar os valores da empresa nem inferir responsabilidade. */
export function officialDebtDescriptionLines(task:Pick<ProcessTask,'adminCancellationData'>,includeUnclassified=false):string[]{
 const admin=task.adminCancellationData;
 if(!admin)return [];
 const charges=administrativeChargeSummary(admin),fiscal=charges.iptu;
 const client:Periods=new Map(),company:Periods=new Map(),unknown:Periods=new Map();
 const sale=normalizeSaleDate(admin.saleDate),saleYear=sale?Number(sale.slice(0,4)):undefined;
 const knownClient=(item:AnnualRevenue)=>{const year=revenueYear(item);return saleYear!==undefined&&year!==undefined&&year>saleYear;};
 for(const [index,item] of fiscal.itemResults.entries()){
  if(item.isCost||item.future||!positive(item.totalAmount))continue;
  const source=admin.iptuRevenueItems?.[index];
  if(!source)continue;
  if(source.costTypeId==='iptu-cost'||/^CUSTAS? (?:DE |DO )?IPTU\b/i.test(source.description||''))continue;
  const classification=revenueShareDisplay(item);
  if((classification==='company'||classification==='split')&&positive(item.companyAmount)&&
    (item.responsibilityConfirmed||isOutsideClientResponsibility(source,admin.saleDate))){
   addRevenue(company,source,item.responsibilityConfirmed?item.year:undefined);
  }
  if(positive(item.calculatedAmount)){
   if(classification==='client'||classification==='split'||knownClient(source))addRevenue(client,source,item.responsibilityConfirmed?item.year:undefined);
   else if(includeUnclassified){
    const kind=classifyMunicipalRevenue(source),legacy=kind==='iptu'?admin.iptuYearsDescription:kind==='lixo'?admin.wasteFeeYearsDescription:undefined;
    const period=source.period?.trim()||(Number.isInteger(source.year)?String(source.year):legacy);
    if(period)addPeriod(unknown,revenueName(source),period);
   }
  }
 }
 if(!fiscal.itemResults.some(item=>!item.isCost)){
  // Base anual confirmada: o exercício canônico, sem inferir os períodos legados.
  if(positive(admin.iptuBaseValue)&&fiscal.responsibilityConfirmed){
   if(positive(fiscal.clientAmount))addPeriod(client,'IPTU',String(fiscal.year));
   if(positive(fiscal.companyAmount))addPeriod(company,'IPTU',String(fiscal.year));
  }else if(includeUnclassified&&positive(charges.iptuAmount)&&admin.iptuYearsDescription)addPeriod(unknown,'IPTU',admin.iptuYearsDescription);
 }
 // Preservar a descrição histórica sem atribuir responsabilidade inexistente.
 if(includeUnclassified&&!client.has('LIXO')&&!company.has('LIXO')&&!unknown.has('LIXO')&&positive(admin.wasteFeeProportionalAmount)&&admin.wasteFeeYearsDescription)
  addPeriod(unknown,'LIXO',admin.wasteFeeYearsDescription);
 for(const item of admin.additionalRevenues||[]){
  if(!positive(item.amount))continue;
  if(isOutsideClientResponsibility(item,admin.saleDate))addRevenue(company,item);
  else if(knownClient(item))addRevenue(client,item);
  else if(includeUnclassified&&item.period)addPeriod(unknown,upper(item.description),item.period);
 }
 return [...render(client,'CLIENTE'),...render(company,'EMPRESA'),...(includeUnclassified?render(unknown):[])];
}

/** Complementa modelos automáticos/configurados sem duplicar linhas.
 * Não usar em comentários manuais ou registros históricos publicados. */
export function withOfficialDebtDescription(task:Pick<ProcessTask,'adminCancellationData'>,text:string):string{
 if(!text.trim())return text;
 const confirmed=officialDebtDescriptionLines(task);
 const generic=new Map<string,string>();
 for(const line of confirmed){
  const reference=line.replace(/ \((?:CLIENTE|EMPRESA)\)$/,'');
  if(!generic.has(reference))generic.set(reference,line);
 }
 // Uma referência antiga exatamente igual pode receber o rótulo no lugar.
 // Não reescrever outras descrições nem prosa dos modelos configurados.
 const originalLines=text.split(/\r?\n/);
 const originalSet=new Set(originalLines.map(line=>line.trim()));
 const updated=originalLines.map(line=>{const labeled=generic.get(line.trim());return labeled&&!originalSet.has(labeled)?labeled:line;}).join(text.includes('\r\n')?'\r\n':'\n');
 const existing=new Set(updated.split(/\r?\n/).map(line=>line.trim()));
 const missing=confirmed.filter(line=>!existing.has(line));
 return missing.length?updated.trimEnd()+'\n\n'+missing.join('\n'):updated;
}
