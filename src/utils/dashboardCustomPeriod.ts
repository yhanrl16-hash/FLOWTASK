import { resolveDashboardPeriod, type DashboardCustomDates, type DashboardPeriodRange } from './dashboardPeriodRange.ts';

type Range = Extract<DashboardPeriodRange, { kind: 'range' }>;
export type DashboardCustomPeriodState = {
  draft: DashboardCustomDates;
  applied: Range | null;
  error: string;
};

export function initialCustomPeriod(): DashboardCustomPeriodState {
  return { draft: { from: '', to: '' }, applied: null, error: '' };
}

export function editCustomPeriod(previous: DashboardCustomPeriodState, field: keyof DashboardCustomDates, value: string): DashboardCustomPeriodState {
  return { ...previous, draft: { ...previous.draft, [field]: value }, error: '' };
}

export function applyCustomPeriod(previous: DashboardCustomPeriodState, now: Date): DashboardCustomPeriodState {
  const result = resolveDashboardPeriod('custom', now, previous.draft);
  if (result.kind === 'range') return { ...previous, applied: result, error: '' };
  const error = result.kind === 'invalid' && result.reason === 'custom-required'
    ? 'Informe a data inicial e a data final.'
    : result.kind === 'invalid' && result.reason === 'reversed-custom-range'
      ? 'A data final não pode ser anterior à inicial.'
      : 'Informe datas válidas.';
  return { ...previous, error };
}

export function clearCustomPeriod(): DashboardCustomPeriodState {
  return initialCustomPeriod();
}

export function customPeriodHasUnappliedChanges(state: DashboardCustomPeriodState): boolean {
  return state.applied !== null &&
    (state.applied.startDay !== state.draft.from || state.applied.endDay !== state.draft.to);
}

export function formatCustomPeriodDay(iso: string): string {
  // Formatar a data civil validada, sem convertê-la para um instante UTC.
  const [year, month, day] = iso.split('-');
  return day + '/' + month + '/' + year;
}
