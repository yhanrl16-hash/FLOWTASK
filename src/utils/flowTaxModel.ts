import type {TaxRow} from './taxResponsibilitySimulation';
import {reconcileTaxRow} from './taxResponsibilitySimulation';
export type TaxOverrides=Record<string,{bill?:string;client?:string}>;
export const taxViewRows=(rows:TaxRow[],overrides:TaxOverrides)=>rows.map(row=>({...row,...reconcileTaxRow(row,overrides[row.id]?.bill,overrides[row.id]?.client),adjusted:overrides[row.id]?.bill!==undefined||overrides[row.id]?.client!==undefined}));
export type TaxViewRow=ReturnType<typeof taxViewRows>[number];
export function taxTotals(rows:readonly TaxViewRow[]){
 const sum=(key:'bill'|'client'|'company')=>rows.length===0||rows.some(r=>r[key]===null)?null:rows.reduce((n,r)=>n+(r[key]??0),0);
 return {bill:sum('bill'),client:sum('client'),company:rows.every(r=>r.valid)?sum('company'):null};
}
export const taxReady=(rows:readonly TaxViewRow[],warnings:readonly string[])=>rows.length>0&&rows.every(r=>r.valid)&&warnings.length===0;
export function taxGroups(rows:readonly TaxViewRow[]){
 const groups=new Map<string,TaxViewRow[]>();for(const row of rows){const key=row.year===undefined?'Não identificado':String(row.year);const group=groups.get(key)||[];group.push(row);groups.set(key,group);}
 return [...groups.entries()].map(([year,items])=>({year,items,totals:taxTotals(items)}));
}
export function taxRowIssues(row:TaxViewRow){
 return [!row.year?'Exercício não identificado.':'',row.bill===null?'Integral inválido ou ausente.':'',row.client===null?'Proporcional inválido ou ausente.':'',row.company!==null&&row.company<0?'Cliente excede o boleto integral.':'',!row.confirmed&&!row.adjusted?'Responsabilidade original não confirmada.':'',!row.valid?'Receita requer conferência.':''].filter(Boolean);
}
export const taxSourceSignature=(rows:readonly TaxRow[],warnings:readonly string[],parameters:unknown)=>JSON.stringify({rows,warnings,parameters});
export function taxDiagnostic(rows:TaxViewRow[],warnings:string[],parameters:unknown,overrides:TaxOverrides,view:{tab:string;year:string},version:string){
 return {format:'FLOWTASK_FLOWTAX_DIAGNOSTIC_V1',version,generatedAt:new Date().toISOString(),view,parameters,source:'buildTaxResponsibility → optionalIptuPeriod → reconcileTaxRow → taxTotals',unit:'centavos',adminFeeIncluded:false,scope:'Todos os exercícios; filtro apenas visual',ready:taxReady(rows,warnings),warnings,totals:taxTotals(rows),groups:taxGroups(rows).map(g=>({year:g.year,totals:g.totals})),rows:rows.map(r=>({year:r.year??null,revenue:r.revenue,periods:r.periods,sourceCents:r.sourceCents,originalBillCents:r.billCents,originalClientCents:r.clientCents,displayedBillCents:r.bill,displayedClientCents:r.client,displayedCompanyCents:r.company,adjusted:r.adjusted,overrides:overrides[r.id]??null,valid:r.valid,issues:taxRowIssues(r),trace:r.trace??[]})),limitations:'Modelo renderizado e entradas numéricas da simulação; não é prova de quitação nem captura do servidor. Sem identificação do cliente ou do imóvel. Receita livre pode conter informação cadastrada; revisar antes de compartilhar.'};
}
