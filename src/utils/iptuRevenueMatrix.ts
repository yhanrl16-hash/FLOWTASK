import type {AnnualRevenue} from '../types';
import {isIptuCost} from './administrativeCharges';
export type MunicipalRevenueKind='iptu'|'lixo'|'cip'|'honorarios';
export const MUNICIPAL_REVENUE_COLUMNS:ReadonlyArray<{kind:MunicipalRevenueKind;label:string}>=[
 {kind:'iptu',label:'IPTU'}, {kind:'lixo',label:'LIXO'}, {kind:'cip',label:'CIP'}, {kind:'honorarios',label:'HONORÁRIOS'}
];
export function classifyMunicipalRevenue(item:AnnualRevenue):MunicipalRevenueKind|null{
 if(isIptuCost(item))return null;
 const key=(item.costTypeId||'').toLocaleLowerCase('pt-BR');
 const desc=(item.description||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLocaleUpperCase('pt-BR');
 if(/honor[aá]ri/i.test(key)||/\bHONORARIOS?\b/.test(desc))return 'honorarios';
 if(key==='iptu'||key==='iptu-base')return 'iptu';
 if(['lixo','taxa-lixo','waste','waste-fee'].includes(key))return 'lixo';
 if(['cip','iluminacao-publica','contribuicao-iluminacao'].includes(key))return 'cip';

 if(/\bCIP\b|ILUMINACAO PUBLICA/.test(desc))return 'cip';
 if(/\bLIXO\b|RESIDUOS SOLIDOS/.test(desc))return 'lixo';
 if(/\bIPTU\b|\bITU\b/.test(desc))return 'iptu';
 return null;
}
export function updateMunicipalRevenue(
 items:AnnualRevenue[],year:number,kind:MunicipalRevenueKind,amount:number,currentYear:number,annualBase=0,id?:string
):AnnualRevenue[]{
 if(!Number.isInteger(year)||year<1900||year>9999||!Number.isFinite(amount)||amount<0||!Number.isFinite(currentYear))throw Error('Valor ou exercício inválido.');
 const rounded=Math.round(amount*100)/100;
 if(id){
  if(!items.some(i=>i.id===id&&(i.year??currentYear)===year&&classifyMunicipalRevenue(i)===kind))throw Error('Receita não encontrada neste exercício.');
  return items.map(i=>i.id===id?{...i,amount:rounded}:i);
 }
 const next=[...items];
 if(!next.some(item=>!isIptuCost(item))&&annualBase>0&&!(year===currentYear&&kind==='iptu'))
  next.push({id:crypto.randomUUID(),costTypeId:'iptu',description:'IPTU',period:String(currentYear),year:currentYear,amount:annualBase,calculationMode:'annual_proportional',useCalculationDate:true});
 next.push({id:crypto.randomUUID(),costTypeId:kind,description:kind==='lixo'?'Taxa de lixo':kind==='cip'?'CIP':kind==='honorarios'?'Honorários':'IPTU',period:String(year),year,amount:rounded,calculationMode:kind!=='honorarios'&&year===currentYear?'annual_proportional':'integral',useCalculationDate:kind!=='honorarios'&&year===currentYear});
 return next;
}

/** Display only effective shares, without treating an unverified fraction as a responsibility. */
export function revenueShareDisplay(share?:{clientAmount:number;companyAmount:number;responsibilityConfirmed:boolean;outsideClientResponsibility?:boolean}):'split'|'client'|'company'|'none'{
 if(!share||(!share.responsibilityConfirmed&&!share.outsideClientResponsibility))return 'none';
 const client=share.clientAmount>0,company=share.companyAmount>0;
 return client&&company?'split':client?'client':company?'company':'none';
}

/** Valida um exercício histórico digitado, sem aceitar texto, decimais ou anos futuros. */
export function parseAdditionalMunicipalYear(value:string,currentYear:number):number|null{
 const input=value.trim();
 if(!/^[0-9]{4}$/.test(input))return null;
 const year=Number(input);
 return Number.isInteger(currentYear)&&year>=1900&&year<currentYear?year:null;
}
