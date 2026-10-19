import assert from 'node:assert/strict';
import { optionalIptuPeriod as calc, cartorioRevenueTotal, administrativeChargeSummary } from '../src/utils/administrativeCharges';
import { getAdministrativeRefund } from '../src/utils/refundDeductions';
import type { AnnualRevenue, AdministrativeCancellationData, ProcessTask } from '../src/types';
const row = (year: number, amount: number): AnnualRevenue => ({useCalculationDate:true,id: String(year), description: 'IPTU', period: String(year), year, amount});
assert.equal(calc('2026-01-01',360,0,'2026-01-01').daysElapsed,1);
assert.equal(calc('2026-01-01',360,0,'2026-01-01').totalPendingAmount,1);
assert.equal(calc('2026-03-01',360,0,'2026-02-01').totalPendingAmount,60);
assert.equal(calc('2024-02-29',3600,10,'2024-01-01').totalPendingAmount,660);
assert.equal(calc('2026-12-31',3600,10,'2026-01-01').totalPendingAmount,4015);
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
const admin={iptuStartDate:'2026-01-01',calculationDate:'2026-10-14',iptuBaseValue:0,iptuAdminRate:10,iptuRevenueItems:[row(2025,1000),row(2026,3600)],cartorioCostsAmount:300,costRevenueItems:costs,refundBaseAmount:10000} as AdministrativeCancellationData;
const loaded=JSON.parse(JSON.stringify(admin));
const total=administrativeChargeSummary(loaded);assert.equal(total.total,4707);assert.equal(total.costsAmount,450);
assert.equal(getAdministrativeRefund({adminCancellationData:loaded} as ProcessTask).finalAmount,10000);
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
assert.equal(calc('2024-12-31',360,0).totalPendingAmount,366);
console.log('Base comercial 360 com dias corridos inclusivos: exemplo impresso R$ 2.287,74 validado.');
assert.equal(calc('2026-10-07',691.92,0,'',[],365).proportionalAmount,530.79);
assert.equal(calc('2026-10-07',691.92,0,'',[],360).proportionalAmount,538.16);
assert.equal(calc('2024-02-29',366,0,'',[],366).proportionalAmount,60);
assert.ok(calc('2026-10-07',691.92,0,'',[],0).error);assert.ok(calc('2026-10-07',691.92,0,'',[],-1).error);
assert.equal(administrativeChargeSummary({...admin,iptuRevenueItems:[],calculationDate:'2026-10-07',iptuBaseValue:691.92,iptuAdminRate:0,iptuYearDivisor:365}).iptuAmount,530.79);
console.log('Divisor 360/365/366, inválidos e divisor persistido por processo: OK.');
