import { calculateProportionalFromDates } from './processCalculations';
import type { AdditionalRevenue } from '../types';
export function optionalIptuPeriod(date: string, annualBase = 0, rate = 0) {
  const year = new Date().getFullYear();
  const empty = { ...calculateProportionalFromDates(`${year}-01-01`, 0, 0), daysElapsed: 0, proportionalMonths: 0, fractionOfYear: 0, calcDateFormatted: 'Não informada' };
  if (!date) return empty;
  try { const result = calculateProportionalFromDates(date, annualBase, rate); return { ...result, proportionalAmount: Math.round(result.proportionalAmount * 100) / 100, adminFeeAmount: Math.round(result.adminFeeAmount * 100) / 100, totalPendingAmount: Math.round(result.totalPendingAmount * 100) / 100 }; } catch { return empty; }
}
export const additionalRevenueTotal = (items: AdditionalRevenue[] = [], onlyDiscounts = false) => items.reduce((sum, item) => sum + (onlyDiscounts && !item.discountFromRefund ? 0 : Math.round(item.amount * 100)), 0) / 100;
