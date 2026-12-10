import assert from 'node:assert/strict';
import { optionalIptuPeriod as calc, cartorioRevenueTotal, administrativeChargeSummary, administrativeCostItems, iptuCostTotal } from '../src/utils/administrativeCharges';
import { getAdministrativeRefund } from '../src/utils/refundDeductions';
import type { AnnualRevenue, AdministrativeCancellationData, ProcessTask } from '../src/types';
const row = (year: number, amount: number): AnnualRevenue => ({useCalculationDate:true,id: String(year), description: 'IPTU', period: String(year), year, amount});
assert.equal(calc('2026-01-01',360,0,'2026-01-01').daysElapsed,1);
assert.equal(calc('2026-01-01',360,0,'2026-01-01').totalPendingAmount,1);
assert.equal(calc('2026-03-01',360,0,'2026-02-01').totalPendingAmount,60);
assert.equal(calc('2024-02-29',3600,10,'2024-01-01').totalPendingAmount,660);
assert.equal(calc('2026-12-31',3600,10,'2026-01-01').totalPendingAmount,3960);
const annual=calc('2026-10-14',99999,10,'2026-01-01',[row(2025,1000),row(2026,3600)]);
assert.equal(annual.daysElapsed,287);assert.equal(annual.proportionalAmount,3870);assert.equal(annual.totalPendingAmount,4257);
assert.equal(annual.itemResults[0].calculatedAmount,1000);assert.equal(annual.itemResults[1].calculatedAmount,2870);
assert.equal(calc('2026-01-01',0,0,'2025-12-01',[row(2025,100),row(2026,360)]).totalPendingAmount,101);
assert.equal(calc('',3600,10).totalPendingAmount,0);
assert.equal(calc('2026-01-01',3600,10,'2026-02-01').totalPendingAmount,11);
assert.equal(calc('2026-01-01',3600,10,'2026-02-01').effectiveStart,'2026-01-01');
assert.ok(calc('2026-02-30',3600,10).error);
assert.equal(calc('2026-01-01',0,0,'2026-01-01',[row(2027,500)]).totalPendingAmount,0);
assert.equal(calc('2026-12-31',0,0,'2026-01-01',[row(2026,0.1),{...row(2026,0.2),id:'b'}]).totalPendingAmount,0.3);
const costs=[{id:'cost1',description:'Notificação',period:'2025',amount:100,discountFromRefund:false},{id:'cost2',description:'Certidão',period:'2026',amount:50,discountFromRefund:false}];
assert.equal(cartorioRevenueTotal(300,costs),450);
assert.equal(cartorioRevenueTotal(0,[{id:'old',description:'Custas de cartório',year:2022,period:'2022',amount:120,discountFromRefund:false}], '2026-01-01'),120,'Custas não dependem do ano da venda');
const admin={iptuStartDate:'2026-01-01',calculationDate:'2026-10-14',iptuBaseValue:0,iptuAdminRate:10,iptuRevenueItems:[row(2025,1000),row(2026,3600)],cartorioCostsAmount:300,costRevenueItems:costs,refundBaseAmount:10000} as AdministrativeCancellationData;
const loaded=JSON.parse(JSON.stringify(admin));
const total=administrativeChargeSummary(loaded);assert.equal(total.total,4707);assert.equal(total.costsAmount,450);
assert.equal(getAdministrativeRefund({adminCancellationData:loaded} as ProcessTask).finalAmount,5293);
assert.equal(administrativeChargeSummary({...admin,iptuRevenueItems:[],iptuBaseValue:3600}).iptuAmount,3157);
console.log('20 verificações: datas inclusivas, ano bissexto, ano completo, último ano proporcional, taxa, receitas, arredondamento, período inválido, serialização e ausência de desconto duplicado.');
const markedOnly=calc('2026-01-01',0,10,'',[
 {id:'selected',description:'IPTU proporcional',period:'2026',year:2026,amount:360,useCalculationDate:true},
 {id:'other',description:'Outra receita',period:'2026',year:2026,amount:360,useCalculationDate:false},
 {id:'legacy',description:'Receita sem marcação',period:'2026',year:2026,amount:100},
]);
assert.equal(markedOnly.itemResults[0].calculatedAmount,1);
assert.equal(markedOnly.itemResults[1].calculatedAmount,360);
assert.equal(markedOnly.itemResults[2].calculatedAmount,100);
assert.equal(markedOnly.adminFeeAmount,46.1);assert.equal(markedOnly.totalPendingAmount,507.1);
assert.equal(calc('',0,10,'',[{id:'x',description:'Integral sem data',period:'',amount:100}]).totalPendingAmount,110);
assert.equal(calc('2026-01-01',0,0,'',[{id:'x',description:'Futuro não marcado',period:'2027',year:2027,amount:100}]).totalPendingAmount,100);
const reloaded=JSON.parse(JSON.stringify(markedOnly.itemResults));assert.equal(reloaded[0].useCalculationDate,true);assert.equal(reloaded[1].useCalculationDate,false);
console.log('Proporcional explícito por linha: demais receitas integrais, taxa sobre todas, sem data e persistência: OK.');

const commercial=calc('2026-10-07',691.92,10,'',[row(2026,691.92),row(2025,732.90),row(2024,713.93),row(2023,94.77)]);
assert.equal(commercial.daysElapsed,280);assert.equal(commercial.calculationYearDays,360);assert.equal(commercial.itemResults[0].calculatedAmount,538.16);assert.equal(commercial.proportionalAmount,2079.76);assert.equal(commercial.adminFeeAmount,207.98);assert.equal(commercial.totalPendingAmount,2287.74);
assert.equal(calc('2024-12-31',360,0).totalPendingAmount,360);
console.log('Base comercial 360 com dias corridos inclusivos: exemplo impresso R$ 2.287,74 validado.');
assert.equal(calc('2026-10-07',691.92,0,'',[],365).proportionalAmount,530.79);
assert.equal(calc('2026-10-07',691.92,0,'',[],360).proportionalAmount,538.16);
assert.equal(calc('2024-02-29',366,0,'',[],366).proportionalAmount,60);
assert.ok(calc('2026-10-07',691.92,0,'',[],0).error);assert.ok(calc('2026-10-07',691.92,0,'',[],-1).error);
assert.equal(administrativeChargeSummary({...admin,iptuRevenueItems:[],calculationDate:'2026-10-07',iptuBaseValue:691.92,iptuAdminRate:0,iptuYearDivisor:365}).iptuAmount,530.79);
console.log('Divisor 360/365/366, inválidos e divisor persistido por processo: OK.');


/* Reference spreadsheet 29/10/2026: annual IPTU + lixo, 302 calendar days
   using 365 as divisor. No hidden difference is added to the administrative fee. */
const spreadsheetRows:AnnualRevenue[]=[
 {id:'2026-iptu',description:'IPTU',year:2026,period:'2026',amount:415.99,useCalculationDate:true},
 {id:'2026-lixo',description:'Taxa de lixo',year:2026,period:'2026',amount:29.33,useCalculationDate:true},
 ...([2025,2024,2023,2022,2021,2020] as const).map((year,index)=>({
  id:String(year),description:'IPTU',year,period:String(year),
  amount:[429.59,475.11,521.48,554.25,604.91,680.51][index],
  useCalculationDate:false
 }))
];
const sheet=calc('2026-10-29',0,10,'',spreadsheetRows,365,'2019-05-08');
assert.equal(sheet.daysElapsed,302);
assert.equal(sheet.itemResults[0].calculatedAmount,344.19);
assert.equal(sheet.itemResults[1].calculatedAmount,24.27);
assert.equal(sheet.itemResults[0].calculatedAmount+sheet.itemResults[1].calculatedAmount,368.46);
assert.equal(sheet.proportionalAmount,3634.31);
assert.equal(sheet.adminFeeAmount,363.43);
assert.equal(sheet.totalPendingAmount,3997.74);

// Regressão: 217 dias, divisor comercial e taxa de 10%, respeitando o modo salvo.
const annual529:AnnualRevenue={id:'annual529',costTypeId:'iptu',description:'IPTU',period:'2025',year:2025,amount:529.42,calculationMode:'annual_proportional',useCalculationDate:true};
const proportional529=calc('2025-08-05',0,10,'',[annual529],360,'2023-01-11');
assert.equal(proportional529.daysElapsed,217);assert.equal(proportional529.proportionalAmount,319.12);assert.equal(proportional529.adminFeeAmount,31.91);assert.equal(proportional529.totalPendingAmount,351.03);
const integral529=calc('2025-08-05',0,10,'',[{...annual529,calculationMode:'integral',useCalculationDate:false}],360,'2023-01-11');
assert.equal(integral529.totalPendingAmount,351.03,'Modo integral legado não impede o cálculo anual da matriz');
const intentionalIntegral529=calc('2025-08-05',0,10,'',[{...annual529,calculationMode:'integral',useCalculationDate:false,annualCalculationOverride:'integral'}],360,'2023-01-11');
assert.equal(intentionalIntegral529.totalPendingAmount,582.36,'Exceção integral expressa preserva valor já devido');
const otherYears529=calc('2025-08-05',0,10,'',[{...annual529,year:2024,amount:100,calculationMode:'integral',useCalculationDate:false},{...annual529,year:2023,amount:100,calculationMode:'integral',useCalculationDate:false}],360,'2023-01-11');
assert.equal(otherYears529.totalPendingAmount,110);
for(const kind of ['lixo','cip']){
 const legacy=calc('2025-08-05',0,10,'',[{...annual529,costTypeId:kind,calculationMode:'integral',useCalculationDate:false}],360,'2023-01-11');
 assert.equal(legacy.totalPendingAmount,351.03);
}
for(const kind of ['iptu-cost','honorarios']){
 const fee=calc('2025-08-05',0,10,'',[{...annual529,costTypeId:kind,calculationMode:'integral',useCalculationDate:false}],360,'2023-01-11');
 assert.equal(fee.totalPendingAmount,kind==='iptu-cost'?0:582.36);
 assert.equal(fee.iptuCostsAmount,kind==='iptu-cost'?529.42:0);
}


// A divisão usa centavos e nunca desconta a parcela da empresa.
const splitRows=calc('2025-08-05',0,10,'',[annual529,{...annual529,id:'prev',year:2024,amount:100},{...annual529,id:'sale',year:2023,amount:200}],360,'2023-01-11');
assert.deepEqual(splitRows.itemResults.map(r=>[r.totalAmount,r.clientAmount,r.companyAmount]),[[529.42,319.12,210.30],[100,100,0],[200,0,200]]);
assert.equal(splitRows.totalRevenueAmount,829.42);assert.equal(splitRows.clientAmount,419.12);assert.equal(splitRows.companyAmount,410.30);assert.equal(splitRows.totalPendingAmount,461.03);
assert.equal(splitRows.responsibilityConfirmed,true);
assert.equal(calc('2025-08-05',529.42,10,'',[],360,'2023-01-11').companyAmount,210.30);
assert.equal(calc('2025-08-05',529.42,10).responsibilityConfirmed,false);
assert.equal(calc('2025-12-31',0,0,'',[annual529],360,'2023-01-11').itemResults[0].companyAmount,0);
for(const row of splitRows.itemResults)assert.equal(Math.round(row.clientAmount*100)+Math.round(row.companyAmount*100),Math.round(row.totalAmount*100));

const separateFee:AnnualRevenue={id:'fee-separate',costTypeId:'iptu-cost',description:'Custas de IPTU',period:'',amount:150,useCalculationDate:true,calculationMode:'annual_proportional',year:2023};
const separate={calculationDate:'2025-08-05',saleDate:'2023-01-11',iptuRevenueItems:[annual529,separateFee],iptuAdminRate:10,iptuCostsAmount:20,cartorioCostsAmount:50,refundBaseAmount:1000} as AdministrativeCancellationData;
const separated=administrativeChargeSummary(separate);
assert.equal(separated.iptu.proportionalAmount,319.12);
assert.equal(separated.iptu.adminFeeAmount,31.91);
assert.equal(separated.iptuAmount,351.03);
assert.equal(separated.iptuCosts,170);
assert.equal(separated.total,571.03);
assert.equal(iptuCostTotal(separate),170);
assert.equal(administrativeCostItems(separate).find(row=>row.label==='Custas de IPTU')?.amount,170);
const split=getAdministrativeRefund({adminCancellationData:separate} as ProcessTask);
assert.equal(split.allocationRows[0].amount,351.03);
assert.equal(split.allocationRows[1].amount,220);
assert.equal(split.finalAmount,428.97);
const feeOnly=calc('',0,50,'',[separateFee,{...separateFee,id:'legacy-fee',costTypeId:undefined,amount:20}]);
assert.equal(feeOnly.totalPendingAmount,0);
assert.equal(feeOnly.adminFeeAmount,0);
assert.equal(feeOnly.iptuCostsAmount,170);
assert.equal(calc('2025-08-05',529.42,10,'',[separateFee],360,'2023-01-11').totalPendingAmount,351.03);
