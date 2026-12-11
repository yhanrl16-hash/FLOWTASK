import type {AdministrativeCancellationData, AnnualRevenue} from '../types';
import {optionalIptuPeriod,normalizeIptuCalculationDay,isIptuCost} from './administrativeCharges';
import {classifyMunicipalRevenue,MUNICIPAL_REVENUE_COLUMNS} from './iptuRevenueMatrix';
import {revenueYear,normalizeSaleDate} from './revenueResponsibility';

export type TaxTrace={ordinal:number;year:number|undefined;calculatedYear:number;sourceCents:number|null;clientCents:number|null;proportional:boolean;outsideClientResponsibility:boolean;future:boolean;confirmed:boolean;fraction:number};
export type TaxRow={id:string;year:number|undefined;revenue:string;periods:string[];sourceCents:number;clientCents:number;billCents:number;confirmed:boolean;trace?:TaxTrace[]};
export const toTaxCents=(amount:number):number|null=>{
 const cents=Math.round((amount+Number.EPSILON)*100);
 return Number.isFinite(amount)&&amount>=0&&Number.isSafeInteger(cents)?cents:null;
};
export function buildTaxResponsibility(admin:Partial<AdministrativeCancellationData>|undefined){
 const rows:TaxRow[]=[];
 const warnings:string[]=[];
 if(!admin)return {rows,warnings:['Este processo não possui cálculo de IPTU cadastrado.']};
 const day=normalizeIptuCalculationDay(admin.calculationDate||'');
 const calculationYear=day?Number(day.slice(0,4)):undefined;
 let items:AnnualRevenue[]=(admin.iptuRevenueItems||[]).filter(item=>!isIptuCost(item));
 if(!items.length&&(admin.iptuBaseValue||0)>0)items=[{id:'legacy-base',description:'IPTU',costTypeId:'iptu',period:calculationYear?String(calculationYear):'',year:calculationYear,amount:admin.iptuBaseValue!,useCalculationDate:true,calculationMode:'annual_proportional'}];
 if(!items.length&&!(admin.iptuRevenueItems||[]).some(isIptuCost)&&(admin.iptuPendingAmount||0)>0)warnings.push('IPTU agregado sem discriminação por exercício: confira o cálculo de origem. Não foi distribuído automaticamente.');
 if((admin.wasteFeeAnnualAmount||0)>0||(admin.wasteFeeProportionalAmount||0)>0){
  if(!items.some(item=>classifyMunicipalRevenue(item)==='lixo'))warnings.push('Taxa de lixo legada sem exercício discriminado: confira a origem antes do lançamento.');
 }
 if(!day||!normalizeSaleDate(admin.saleDate))warnings.push('Datas de venda e cálculo são necessárias para confirmar a responsabilidade automática.');
 const calc=optionalIptuPeriod(admin.calculationDate||'',0,0,admin.iptuStartDate,items,admin.iptuYearDivisor,admin.saleDate);
 if(calc.error)warnings.push(calc.error);
 const groups=new Map<string,TaxRow>();
 items.forEach((item,index)=>{
  const share=calc.itemResults[index];
  const year=revenueYear(item);
  const kind=classifyMunicipalRevenue(item);
  const revenue=item.costTypeId==='iptu-cost'?'CUSTAS DE IPTU':MUNICIPAL_REVENUE_COLUMNS.find(c=>c.kind===kind)?.label||(item.description||'Receita não identificada').trim().toUpperCase();
  const source=toTaxCents(item.amount),client=toTaxCents(share.clientAmount);
  const key=JSON.stringify([year??null,revenue]);
  const row=groups.get(key)||{id:key,year,revenue,periods:[],sourceCents:0,clientCents:0,billCents:0,confirmed:true};
  if(item.period&&!row.periods.includes(item.period))row.periods.push(item.period);
  row.sourceCents+=source??0;
  row.billCents+=source??0;
  row.clientCents+=client??0;
  row.confirmed=row.confirmed&&Boolean(year&&share.year===year&&share.responsibilityConfirmed&&!share.future&&source!==null&&client!==null&&client<=source);
  (row.trace??=[]).push({ordinal:index+1,year,calculatedYear:share.year,sourceCents:source,clientCents:client,proportional:share.isProportional,outsideClientResponsibility:share.outsideClientResponsibility,future:share.future,confirmed:share.responsibilityConfirmed,fraction:share.outsideClientResponsibility?0:share.isProportional?calc.fractionOfYear:1});
  groups.set(key,row);
 });
 rows.push(...groups.values());
 // O integral atualizado cadastrado refere-se ao IPTU do exercício de cálculo,
 // nunca a outras receitas ou ao total histórico.
 const updated=admin.iptuOriginalPeriodAmount;
 if(updated!==undefined){
  const current=rows.find(r=>r.year===calculationYear&&r.revenue==='IPTU'&&calculationYear!==undefined);
  const cents=toTaxCents(updated);
  if(current&&cents!==null)current.billCents=cents;
  else if(updated!==0)warnings.push('Valor atualizado de IPTU sem exercício de cálculo correspondente; confira o boleto manualmente.');
 }
 rows.sort((a,b)=>(a.year??9999)-(b.year??9999)||a.revenue.localeCompare(b.revenue,'pt-BR'));
 return {rows,warnings};
}
export function reconcileTaxRow(row:TaxRow,billInput?:string,clientInput?:string){
 const parse=(value:string|undefined,fallback:number)=>value===undefined?fallback:value.trim()===''?null:toTaxCents(Number(value));
 const bill=parse(billInput,row.billCents),client=parse(clientInput,row.clientCents);
 const company=bill!==null&&client!==null?bill-client:null;
 const valid=Boolean(row.year&&bill!==null&&client!==null&&company!==null&&company>=0&&(row.confirmed||clientInput!==undefined));
 return {bill,client,company,valid};
}
