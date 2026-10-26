import type {AdministrativeCancellationData} from '../types';
/** Stable only for financial inputs: unrelated notes/payment references don't recalculate imported values. */
export function importedFinancialBasis(admin:Partial<AdministrativeCancellationData>):string{
 const fields=['refundBaseAmount','iptuPendingAmount','iptuCostsAmount','cartorioCostsAmount','inspectionCost','wasteFeeProportionalAmount','iptuBaseValue','iptuAdminRate'] as const;
 const amounts=fields.map(field=>admin[field]||0);
 const rows=(items:{id:string;amount:number;year?:number;period?:string;discountFromRefund?:boolean;useCalculationDate?:boolean;calculationMode?:string}[]=[])=>items.map(i=>[i.id,i.amount,i.year??null,i.period||'',i.discountFromRefund??true,i.useCalculationDate??false,i.calculationMode||'']);
 return JSON.stringify([amounts,admin.calculationDate||'',admin.saleDate||'',admin.iptuYearDivisor??360,rows(admin.iptuRevenueItems),rows(admin.costRevenueItems),rows(admin.additionalRevenues),admin.refundDeductions||[]]);
}
export function activeImportedFinancials(admin:Partial<AdministrativeCancellationData>){
 const source=admin.importedFinancials;
 return source&&source.basis===importedFinancialBasis(admin)?source:undefined;
}
/** Unknown source amounts remain unknown when forms persist their computed cache. */
export function importedProvisionedValue(calculated:number,source:AdministrativeCancellationData['importedFinancials']):number|undefined{
 return source?source.provisioned:calculated;
}
export function importedProvisionedText(calculated:number,source:AdministrativeCancellationData['importedFinancials'],format:(value:number)=>string):string{
 const value=importedProvisionedValue(calculated,source);
 return value===undefined?(source?.provisionedStatus||'Não informado'):format(value);
}
