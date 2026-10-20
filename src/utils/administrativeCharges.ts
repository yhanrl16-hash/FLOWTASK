import type { AdditionalRevenue, AnnualRevenue, AdministrativeCancellationData } from '../types';
const money = (n: number) => Math.round((n + Number.EPSILON) * 100) / 100;
const positive = (n: number) => Number.isFinite(n) ? Math.max(0, n) : 0;
function utcDate(value: string): number | null {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return null;
  const ms = Date.parse(value + 'T00:00:00Z');
  return Number.isFinite(ms) && new Date(ms).toISOString().slice(0, 10) === value ? ms : null;
}
export function optionalIptuPeriod(date: string, annualBase = 0, rate = 0, _legacyStartDate = '', items: AnnualRevenue[] = [], divisor = 360) {
  const end = utcDate(date);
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
  const fractionOfYear = valid ? daysInLastYear / calculationYearDays : 0;
  const itemResults = items.map(item => {
    const itemYear = item.year ?? year;
    const integral = item.useCalculationDate !== true || item.calculationMode === 'integral';
    const isProportional = !integral && itemYear === year;
    const future = !integral && itemYear > year;
    const amount = integral ? money(positive(item.amount)) : valid && !future ? money(positive(item.amount) * (isProportional ? fractionOfYear : 1)) : 0;
    return { ...item, year: itemYear, isProportional, future, calculatedAmount: amount };
  });
  const proportionalAmount = items.length ? money(itemResults.reduce((sum, item) => sum + item.calculatedAmount, 0)) : money(positive(annualBase) * fractionOfYear);
  const adminFeeAmount = money(proportionalAmount * positive(rate) / 100);
  const br = (v: string) => v.split('-').reverse().join('/');
  return { error, effectiveStart, startOfYearFormatted: br(effectiveStart), calcDateFormatted: end === null ? 'Não informada' : br(date), year, daysElapsed, daysInLastYear, totalDaysInYear, calculationYearDays, fractionOfYear, proportionalMonths: fractionOfYear * 12, proportionalAmount, adminFeeAmount, totalPendingAmount: money(proportionalAmount + adminFeeAmount), itemResults };
}
export const additionalRevenueTotal = (items: AdditionalRevenue[] = [], onlyDiscounts = false) => items.reduce((sum, item) => sum + (onlyDiscounts && !item.discountFromRefund ? 0 : Math.round(positive(item.amount) * 100)), 0) / 100;
export const cartorioRevenueTotal = (base = 0, items: AdditionalRevenue[] = []) => money(positive(base) + additionalRevenueTotal(items));
export function administrativeChargeSummary(admin: Partial<AdministrativeCancellationData>) {
  const iptu = optionalIptuPeriod(admin.calculationDate || '', admin.iptuBaseValue, admin.iptuAdminRate, admin.iptuStartDate, admin.iptuRevenueItems, admin.iptuYearDivisor);
  const iptuAmount = admin.calculationDate || admin.iptuRevenueItems?.length ? iptu.totalPendingAmount : admin.iptuPendingAmount || 0;
  const costsAmount = cartorioRevenueTotal(admin.cartorioCostsAmount, admin.costRevenueItems);
  const total = money(iptuAmount + costsAmount + positive(admin.iptuCostsAmount || 0) + positive(admin.wasteFeeProportionalAmount || 0) + additionalRevenueTotal(admin.additionalRevenues));
  return { iptu, iptuAmount, costsAmount, total };
}
/** Converte a contagem inclusiva desde 01/01 em uma data no mesmo exercício. */
export function calculationDateFromDays(year:number,days:number):string {
 if(!Number.isInteger(year)||year<1900||year>9999)throw new Error('Ano de cálculo inválido.');
 const start=Date.UTC(year,0,1),limit=(Date.UTC(year+1,0,1)-start)/86400000;
 if(!Number.isInteger(days)||days<1||days>limit)throw new Error(`Informe uma quantidade inteira de 1 a ${limit} dias para ${year}.`);
 return new Date(start+(days-1)*86400000).toISOString().slice(0,10);
}
