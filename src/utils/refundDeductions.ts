import { additionalRevenueTotal } from './administrativeCharges';
import type { RefundDeduction, AdditionalRevenue, AdministrativeCancellationData, DistratoScreenData, SettlementAgreementData, ProcessCategory } from '../types';

export function calculateRefundBalance(base: number, deductions: RefundDeduction[], additionalRevenues: AdditionalRevenue[] = []) {
  const baseCents = Math.round(base * 100);
  const deductionCents = deductions.reduce((sum, item) => sum + Math.round(item.amount * 100), 0) + Math.round(additionalRevenueTotal(additionalRevenues, true) * 100);
  return { deductionsTotal: deductionCents / 100, finalAmount: (baseCents - deductionCents) / 100 };
}

export function getAdministrativeRefund(task: {category?:ProcessCategory;agreementData?:Partial<SettlementAgreementData>;distratoData?:Partial<DistratoScreenData>;adminCancellationData?:Partial<AdministrativeCancellationData>}) {
  const admin = task.adminCancellationData;
  const base = admin?.refundBaseAmount ?? (task.category==='Acordo Jurídico' ? task.agreementData?.netAmountToReceive : undefined) ?? task.distratoData?.totalToReceive ?? Math.max(0, (admin?.provisionedAmount || 0) - (admin?.retainedAmount || 0));
  return { base, ...calculateRefundBalance(base, admin?.refundDeductions || [], admin?.additionalRevenues || []) };
}
