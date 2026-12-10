import {isOutsideClientResponsibility,revenueYear,normalizeSaleDate} from './revenueResponsibility';
import type { AdditionalRevenue, AnnualRevenue, AdministrativeCancellationData } from '../types';
const money = (n: number) => Math.round((n + Number.EPSILON) * 100) / 100;
const positive = (n: number) => Number.isFinite(n) ? Math.max(0, n) : 0;
function utcDate(value: string): number | null {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return null;
  const ms = Date.parse(value + 'T00:00:00Z');
  return Number.isFinite(ms) && new Date(ms).toISOString().slice(0, 10) === value ? ms : null;
}
/** Reconhece a data civil de um campo date OU datetime-local sem converter fuso.
 * O cálculo proporcional nunca deve usar o horário para alterar o dia. */
export function normalizeIptuCalculationDay(input:string):string{
 const date=input.trim();
 if(!/^\d{4}-\d{2}-\d{2}(?:T\d{2}:\d{2}(?::\d{2}(?:\.\d{1,3})?)?(?:Z|[+-]\d{2}:\d{2})?)?$/.test(date))
  return '';
 if(date.length>10&&!Number.isFinite(Date.parse(date)))return '';
 const day=date.slice(0,10);
 return utcDate(day)!==null?day:'';
}
/** Linhas anuais tipadas da matriz municipal usam automaticamente a competência
 * do exercício de cálculo. Flags integrais antigas não desativam essa regra.
 * Uma exceção integral explícita distingue valores já proporcionados. */
export function isAutomaticAnnualMunicipalRevenue(item:AnnualRevenue):boolean{
 const type=(item.costTypeId||'').trim().toLowerCase();
 return ['iptu','iptu-base','lixo','taxa-lixo','waste','waste-fee','cip','iluminacao-publica','contribuicao-iluminacao'].includes(type);
}
/** Custas municipais são despesas integrais, nunca tributos proporcionais.
 * Reconhece o tipo canônico e a descrição histórica sem tipo cadastrado. */
export function isIptuCost(item:Pick<AnnualRevenue,'costTypeId'|'description'>):boolean{
 const type=(item.costTypeId||'').trim().toLowerCase();
 const label=(item.description||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').trim().toLowerCase();
 return type==='iptu-cost'||(!type&&/^custas?\s+(?:(?:de|do)\s+)?iptu\b/.test(label));
}
export function iptuCostTotal(admin:Partial<AdministrativeCancellationData>):number{
 return (Math.round(positive(admin.iptuCostsAmount||0)*100)+(admin.iptuRevenueItems||[]).filter(isIptuCost).reduce((sum,item)=>sum+Math.round(positive(item.amount)*100),0))/100;
}
export function optionalIptuPeriod(date: string, annualBase = 0, rate = 0, _legacyStartDate = '', items: AnnualRevenue[] = [], divisor = 360, saleDate = '') {
  const calculationDay=normalizeIptuCalculationDay(date);
  const end = utcDate(calculationDay);
  const year = end === null ? new Date().getFullYear() : new Date(end).getUTCFullYear();
  // O período proporcional começa sempre em 01/01 do ano da data de cálculo.
  const effectiveStart = `${year}-01-01`;
  const start = utcDate(effectiveStart);
  const yearStart = Date.UTC(year, 0, 1), yearEnd = Date.UTC(year + 1, 0, 1);
  const totalDaysInYear = (yearEnd - yearStart) / 86400000;
  const error = !Number.isFinite(divisor)||divisor<=0 ? 'Informe um divisor positivo.' : date && end === null ? 'Data de cálculo inválida.' : start === null ? 'Data inicial inválida.' : end !== null && start > end ? 'A data inicial não pode ser posterior à data de cálculo.' : '';
  const valid = end !== null && start !== null && !error;
  const daysElapsed = valid ? (end - start) / 86400000 + 1 : 0;
  const daysInLastYear = valid ? Math.max(0, (end - Math.max(start, yearStart)) / 86400000 + 1) : 0;
  const calculationYearDays = divisor;
  // A divisão de responsabilidade não pode atribuir mais de 100% da receita ao cliente.
  const fractionOfYear = valid ? Math.min(1,daysInLastYear / calculationYearDays) : 0;
  const itemResults = items.map(item => {
    const itemYear = item.year ?? (normalizeSaleDate(saleDate)?revenueYear(item):undefined) ?? year;
    const automaticAnnual = valid && itemYear === year && isAutomaticAnnualMunicipalRevenue(item);
    const isCost=isIptuCost(item);
    const integral = isCost || item.annualCalculationOverride==='integral' || (automaticAnnual ? false : item.useCalculationDate !== true || item.calculationMode === 'integral');
    const isProportional = !integral && itemYear === year;
    const future = !integral && itemYear > year;
    const outsideClientResponsibility = isCost ? false : isOutsideClientResponsibility({...item,year:itemYear},saleDate);
    const amount = outsideClientResponsibility ? 0 : integral ? money(positive(item.amount)) : valid && !future ? money(positive(item.amount) * (isProportional ? fractionOfYear : 1)) : 0;
    const totalAmount=money(positive(item.amount));
    const clientAmount=amount;
    const companyAmount=(Math.round(totalAmount*100)-Math.round(clientAmount*100))/100;
    const responsibilityConfirmed=Boolean(normalizeSaleDate(saleDate)&&valid);
    return { ...item, isCost, year: itemYear, isProportional, future, outsideClientResponsibility, calculatedAmount: amount, totalAmount, clientAmount, companyAmount, responsibilityConfirmed };
  });
  const taxResults=itemResults.filter(item=>!item.isCost);
  const iptuCostsAmount=itemResults.filter(item=>item.isCost).reduce((sum,item)=>sum+Math.round(item.totalAmount*100),0)/100;
  const proportionalAmount = taxResults.length ? money(taxResults.reduce((sum, item) => sum + item.calculatedAmount, 0)) : (isOutsideClientResponsibility({year},saleDate)?0:money(positive(annualBase) * fractionOfYear));
  const totalRevenueAmount=taxResults.length?taxResults.reduce((sum,item)=>sum+Math.round(item.totalAmount*100),0)/100:money(positive(annualBase));
  const companyAmount=(Math.round(totalRevenueAmount*100)-Math.round(proportionalAmount*100))/100;
  const responsibilityConfirmed=Boolean(normalizeSaleDate(saleDate)&&valid);
  const adminFeeAmount = money(proportionalAmount * positive(rate) / 100);
  const br = (v: string) => v.split('-').reverse().join('/');
  return { error, effectiveStart, startOfYearFormatted: br(effectiveStart), calcDateFormatted: end === null ? 'Não informada' : br(calculationDay), year, daysElapsed, daysInLastYear, totalDaysInYear, calculationYearDays, fractionOfYear, proportionalMonths: fractionOfYear * 12, proportionalAmount, clientAmount:proportionalAmount, companyAmount,totalRevenueAmount,responsibilityConfirmed,adminFeeAmount, iptuCostsAmount, totalPendingAmount: money(proportionalAmount + adminFeeAmount), itemResults };
}
export const additionalRevenueTotal = (items: AdditionalRevenue[] = [], onlyDiscounts = false, saleDate = '') => items.reduce((sum, item) => sum + (isOutsideClientResponsibility(item,saleDate) || (onlyDiscounts && !item.discountFromRefund) ? 0 : Math.round(positive(item.amount) * 100)), 0) / 100;
export const cartorioRevenueTotal = (base = 0, items: AdditionalRevenue[] = [], _saleDate = '') => money(positive(base) + items.reduce((total,item)=>total+Math.round(positive(item.amount)*100),0)/100);
export function administrativeChargeSummary(admin: Partial<AdministrativeCancellationData>) {
  const iptu = optionalIptuPeriod(admin.calculationDate || '', admin.iptuBaseValue, admin.iptuIncludeAdminFee===false?0:admin.iptuAdminRate, admin.iptuStartDate, admin.iptuRevenueItems, admin.iptuYearDivisor,admin.saleDate);
  // Uma data de referência sozinha NÃO comprova IPTU: exige base anual
  // positiva ou receitas identificadas. Preservar agregado legado até conferência.
  const hasCalculatedSource=Boolean((admin.iptuRevenueItems?.length||0)>0||
    (positive(admin.iptuBaseValue||0)>0&&normalizeIptuCalculationDay(admin.calculationDate||'')));
  // Sem lançamentos anuais e sem data, o campo iptuPendingAmount pode conter
  // apenas um agregado antigo/CSV, sem comprovação por exercício.
  // Preservá-lo no processo, mas não lançá-lo automaticamente como débito.
  const legacyIptuAmount=!hasCalculatedSource?money(positive(admin.iptuPendingAmount||0)):0;
  const unverifiedLegacyIptu=legacyIptuAmount>0&&admin.legacyIptuConfirmed!==true;
  const iptuAmount=hasCalculatedSource?iptu.totalPendingAmount:
    admin.legacyIptuConfirmed===true?legacyIptuAmount:0;
  const costsAmount = cartorioRevenueTotal(admin.cartorioCostsAmount, admin.costRevenueItems,admin.saleDate);
  const iptuCosts=iptuCostTotal(admin);
  const total = money(iptuAmount + costsAmount + iptuCosts + positive(admin.wasteFeeProportionalAmount || 0) + additionalRevenueTotal(admin.additionalRevenues,false,admin.saleDate));
  return { iptu, iptuAmount, costsAmount, iptuCosts, total,legacyIptuAmount,unverifiedLegacyIptu,hasCalculatedSource };
}
/** Converte a contagem inclusiva desde 01/01 em uma data no mesmo exercício. */
export function calculationDateFromDays(year:number,days:number):string {
 if(!Number.isInteger(year)||year<1900||year>9999)throw new Error('Ano de cálculo inválido.');
 const start=Date.UTC(year,0,1),limit=(Date.UTC(year+1,0,1)-start)/86400000;
 if(!Number.isInteger(days)||days<1||days>limit)throw new Error(`Informe uma quantidade inteira de 1 a ${limit} dias para ${year}.`);
 return new Date(start+(days-1)*86400000).toISOString().slice(0,10);
}

/** Encargos da segunda parcela, já separados do IPTU calculado. As custas
 * lançadas na ficha IPTU compõem exclusivamente a segunda parcela, sem taxa.
 * O chamador aplica o catálogo por categoria antes desta função. */
export function administrativeCostItems(admin:Partial<AdministrativeCancellationData>,category?:string){
 const items=[
  {label:'Custas de cartório e demais custas',amount:cartorioRevenueTotal(admin.cartorioCostsAmount,admin.costRevenueItems,admin.saleDate)},
  {label:'Custas de IPTU',amount:iptuCostTotal(admin)},
  {label:'Taxa de lixo',amount:admin.wasteFeeProportionalAmount||0},
  {label:'Taxa de vistoria',amount:category==='Distrato Bilateral'?0:admin.inspectionCost||0},
 ];
 return items.map(item=>({...item,amount:Math.round(positive(item.amount)*100)/100})).filter(item=>item.amount>0);
}
