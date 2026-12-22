import type { OperationsPeriod } from './operationsCenter';

export const DASHBOARD_PERIOD_OPTIONS = [
  { id: 'today', label: 'Hoje' },
  { id: 'yesterday', label: 'Ontem' },
  { id: 'week', label: 'Esta semana' },
  { id: 'previousWeek', label: 'Semana anterior' },
  { id: 'month', label: 'Este mês' },
  { id: 'previousMonth', label: 'Mês anterior' },
  { id: 'last30', label: 'Últimos 30 dias' },
  { id: 'last90', label: 'Últimos 90 dias' },
  { id: 'year', label: 'Este ano' },
  { id: 'all', label: 'Todo o período' },
  { id: 'custom', label: 'Período personalizado' },
] as const;

export type DashboardPeriod = typeof DASHBOARD_PERIOD_OPTIONS[number]['id'];
export type DashboardPeriodSelection = {
  selected: DashboardPeriod;
  historical: OperationsPeriod;
};

// Enquanto os cálculos globais não forem integrados, preservar o gráfico legado.
export const initialDashboardPeriodSelection: DashboardPeriodSelection = {
  selected: 'all',
  historical: 'month',
};

function isHistoricalPeriod(value: DashboardPeriod): value is OperationsPeriod {
  return value === 'today' || value === 'week' || value === 'month' || value === 'year';
}

export function selectDashboardPeriod(previous: DashboardPeriodSelection, value: string): DashboardPeriodSelection {
  const option = DASHBOARD_PERIOD_OPTIONS.find(item => item.id === value);
  if (!option) return previous;
  return {
    selected: option.id,
    historical: isHistoricalPeriod(option.id) ? option.id : previous.historical,
  };
}
