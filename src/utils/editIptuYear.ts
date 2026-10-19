import type {AnnualRevenue} from '../types';
/** Edita um lançamento sem alterar o exercício e preserva a base anual legada. */
export function editIptuYear(items:AnnualRevenue[],year:number,amount:number,currentYear:number,annualBase=0,id?:string):AnnualRevenue[]{
 if(!Number.isInteger(year)||year<1900||year>9999||!Number.isFinite(amount)||amount<0)throw new Error('Valor ou exercício inválido.');
 const value=Math.round((amount+Number.EPSILON)*100)/100;
 if(id){if(!items.some(item=>item.id===id))throw new Error('Receita não encontrada.');return items.map(item=>item.id===id?{...item,amount:value}:item);}
 const next=[...items];
 if(!next.length&&annualBase>0)next.push({id:crypto.randomUUID(),costTypeId:'iptu',calculationMode:'annual_proportional',useCalculationDate:true,description:'IPTU',period:String(currentYear),year:currentYear,amount:annualBase});
 next.push({id:crypto.randomUUID(),costTypeId:'iptu',calculationMode:'integral',useCalculationDate:false,description:'IPTU',period:String(year),year,amount:value});
 return next;
}
