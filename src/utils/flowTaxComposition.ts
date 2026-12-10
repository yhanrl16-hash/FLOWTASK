import type {ProcessTask} from '../types';
import {buildTaxResponsibility,toTaxCents} from './taxResponsibilitySimulation';
import {taxViewRows,type TaxOverrides} from './flowTaxModel';
import {allowedCostItems} from '../services/formCatalog';

export type FlowTaxCostDraft={id:string;description:string;sourceCents:number|null;bill:string;client:string};
export type FlowTaxSavedRow={id:string;description:string;year:number|null;sourceCents:number|null;billCents:number;clientCents:number;companyCents:number};
export type FlowTaxComposition={sourceSignature:string;taxOverrides:TaxOverrides;taxRows:FlowTaxSavedRow[];costs:FlowTaxCostDraft[];costRows:FlowTaxSavedRow[];warnings:string[];savedAt:string;savedBy:string};
export type FlowTaxDraft={overrides:TaxOverrides;costs:FlowTaxCostDraft[]};
const canonical=(value:unknown):unknown=>Array.isArray(value)?value.map(canonical):value&&typeof value==='object'?Object.fromEntries(Object.entries(value).filter(([,v])=>v!==undefined).sort(([a],[b])=>a.localeCompare(b)).map(([k,v])=>[k,canonical(v)])):value;
export const stableComposition=(value:unknown)=>JSON.stringify(canonical(value))??'null';

export function flowTaxSources(task:ProcessTask){
 const a=task.adminCancellationData;
 const items=a?allowedCostItems(a.iptuRevenueItems||[],task.category):[];
 const municipalCosts=items.filter(i=>i.costTypeId==='iptu-cost');
 const annualItems=items.filter(i=>i.costTypeId!=='iptu-cost');
 // Custas sem exercício não pertencem à matriz anual. A origem financeira não é regravada.
 const tax=buildTaxResponsibility(a?{...a,iptuRevenueItems:annualItems}:undefined);
 const costs:FlowTaxCostDraft[]=[];
 const add=(id:string,description:string,amount:number|undefined,includeZero=false)=>{
  if(amount===undefined||(!includeZero&&amount===0))return;
  const cents=toTaxCents(amount);
  costs.push({id,description,sourceCents:cents,bill:cents===null?'':(cents/100).toFixed(2),client:cents===null?'':(cents/100).toFixed(2)});
 };
 if(a){
  add('base:iptu','Custas de IPTU — valor avulso',a.iptuCostsAmount);
  add('base:cartorio','Custas de cartório — valor avulso',a.cartorioCostsAmount);
  if(task.category!=='Distrato Bilateral')add('base:inspection','Taxa de vistoria',a.inspectionCost);
  for(const item of municipalCosts)add('iptu:'+item.id,item.description||'Custas de IPTU',item.amount,true);
  for(const item of allowedCostItems(a.costRevenueItems||[],task.category))add('cost:'+item.id,item.description||'Custa administrativa',item.amount,true);
 }
 costs.sort((a,b)=>a.id.localeCompare(b.id));
 const parameters={saleDate:a?.saleDate??null,calculationDate:a?.calculationDate??null,divisor:a?.iptuYearDivisor??360};
 return {...tax,costs,parameters,signature:stableComposition({rows:tax.rows,warnings:tax.warnings,costs,parameters})};
}
export function flowTaxCostRow(row:FlowTaxCostDraft):FlowTaxSavedRow|null{
 const parse=(v:string)=>typeof v==='string'&&v.trim()!==''?toTaxCents(Number(v)):null;
 const bill=parse(row.bill),client=parse(row.client);
 if(!row.description.trim()||row.description.length>140||bill===null||client===null||client>bill)return null;
 return {id:row.id,description:row.description.trim(),year:null,sourceCents:row.sourceCents,billCents:bill,clientCents:client,companyCents:bill-client};
}
export function makeFlowTaxComposition(task:ProcessTask,draft:FlowTaxDraft,expectedSignature:string,savedAt:string,savedBy:string):FlowTaxComposition{
 const source=flowTaxSources(task);
 if(source.signature!==expectedSignature)throw Error('Os dados de origem mudaram. Restaure a origem antes de importar.');
 if(Object.keys(draft.overrides).some(id=>!source.rows.some(row=>row.id===id)))throw Error('Existe um ajuste tributário sem origem atual.');
 const taxRows=taxViewRows(source.rows,draft.overrides).map(row=>{
  if(row.bill===null||row.client===null||row.company===null||row.company<0)throw Error('Confira os valores dos tributos: cliente não pode exceder o integral.');
  return {id:row.id,description:row.revenue,year:row.year??null,sourceCents:row.sourceCents,billCents:row.bill,clientCents:row.client,companyCents:row.company};
 });
 if(draft.costs.length>200||new Set(draft.costs.map(row=>row.id)).size!==draft.costs.length)throw Error('Quantidade ou identidade de custas inválida.');
 if(source.costs.some(row=>!draft.costs.some(d=>d.id===row.id)))throw Error('Uma custa de origem não está presente. Restaure a origem.');
 const costs=draft.costs.map(row=>{
  const original=source.costs.find(item=>item.id===row.id);
  if(!original&&!row.id.startsWith('manual:'))throw Error('Custa sem origem identificada.');
  return {...row,description:original?.description??row.description,sourceCents:original?.sourceCents??null};
 });
 const costRows=costs.map(row=>{const result=flowTaxCostRow(row);if(!result)throw Error('Confira descrição, integral e responsabilidade de cada custa.');return result;});
 if(!taxRows.length&&!costRows.length)throw Error('Não há valores para importar.');
 const warnings=[...source.warnings,...taxViewRows(source.rows,draft.overrides).filter(row=>!row.valid).map(row=>'Conferência pendente: '+row.revenue+' / '+(row.year??'Sem exercício'))];
 return {sourceSignature:source.signature,taxOverrides:draft.overrides,taxRows,costs,costRows,warnings,savedAt,savedBy};
}
export function sameFlowTaxValues(a:FlowTaxComposition|undefined,b:FlowTaxComposition){
 if(!a)return false;
 const {savedAt:_,savedBy:__,...left}=a;
 const {savedAt:___,savedBy:____,...right}=b;
 return stableComposition(left)===stableComposition(right);
}
