import type { DashboardPeriod } from './dashboardPeriodSelection';

export const DASHBOARD_TIME_ZONE = 'America/Sao_Paulo';
export type DashboardCustomDates = { from: string; to: string };
export type DashboardPeriodRange =
  | { kind: 'all' }
  | { kind: 'invalid'; reason: 'invalid-reference' | 'custom-required' | 'invalid-custom-date' | 'reversed-custom-range' | 'invalid-period' }
  | { kind: 'range'; startDay: string; endDay: string; startMs: number; endExclusiveMs: number };

const DAY = 86_400_000;
const calendar = new Intl.DateTimeFormat('en-CA', {
  timeZone: DASHBOARD_TIME_ZONE, calendar: 'gregory', numberingSystem: 'latn',
  year: 'numeric', month: '2-digit', day: '2-digit', era: 'short',
});

// UTC aqui representa apenas uma data civil, sem atribuir o fuso UTC ao dia operacional.
function civilDate(year: number, month: number, day: number): number {
  const date = new Date(0);
  date.setUTCFullYear(year, month - 1, day);
  return date.getTime();
}

function localCivilDay(instant: number): number {
  const parts = calendar.formatToParts(instant);
  const value = (type: string) => parts.find(part => part.type === type)?.value;
  const year = Number(value('year'));
  return civilDate(value('era') === 'BC' ? 1 - year : year, Number(value('month')), Number(value('day')));
}

function dayLabel(day: number): string {
  const d = new Date(day);
  return String(d.getUTCFullYear()).padStart(4, '0') + '-' +
    String(d.getUTCMonth() + 1).padStart(2, '0') + '-' + String(d.getUTCDate()).padStart(2, '0');
}

function parseDay(value: string): number | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  if (!match || Number(match[1]) === 0) return null;
  const day = civilDate(Number(match[1]), Number(match[2]), Number(match[3]));
  return dayLabel(day) === value ? day : null;
}

// Primeiro instante pertencente ao dia no fuso operacional. Busca em torno da
// data civil, sem presumir offset fixo (-03:00), inclusive em horário de verão.
function boundary(day: number): number {
  let low = day - 2 * DAY;
  let high = day + 2 * DAY;
  while (low < high) {
    const mid = Math.floor(low + (high - low) / 2);
    if (localCivilDay(mid) < day) low = mid + 1;
    else high = mid;
  }
  return low;
}

// Intervalo [início, fim exclusivo). Os períodos de calendário atuais abrangem
// o calendário inteiro; o consumidor decide se eventos futuros são elegíveis.
export function resolveDashboardPeriod(period: DashboardPeriod, now: Date, custom?: DashboardCustomDates): DashboardPeriodRange {
  if (period === 'all') return { kind: 'all' };
  let start: number;
  let end: number;
  if (period === 'custom') {
    if (!custom || !custom.from || !custom.to) return { kind: 'invalid', reason: 'custom-required' };
    const from = parseDay(custom.from);
    const to = parseDay(custom.to);
    if (from === null || to === null) return { kind: 'invalid', reason: 'invalid-custom-date' };
    if (from > to) return { kind: 'invalid', reason: 'reversed-custom-range' };
    start = from;
    end = to + DAY;
  } else {
    if (!Number.isFinite(now.getTime())) return { kind: 'invalid', reason: 'invalid-reference' };
    const today = localCivilDay(now.getTime());
    const current = new Date(today);
    const year = current.getUTCFullYear();
    const month = current.getUTCMonth() + 1;
    if (year < 1 || year > 9999) return { kind: 'invalid', reason: 'invalid-reference' };
    const sunday = today - current.getUTCDay() * DAY;
    switch (period) {
      case 'today': start = today; end = today + DAY; break;
      case 'yesterday': start = today - DAY; end = today; break;
      case 'week': start = sunday; end = sunday + 7 * DAY; break;
      case 'previousWeek': start = sunday - 7 * DAY; end = sunday; break;
      case 'month': start = civilDate(year, month, 1); end = civilDate(year, month + 1, 1); break;
      case 'previousMonth': start = civilDate(year, month - 1, 1); end = civilDate(year, month, 1); break;
      case 'last30': start = today - 29 * DAY; end = today + DAY; break;
      case 'last90': start = today - 89 * DAY; end = today + DAY; break;
      case 'year': start = civilDate(year, 1, 1); end = civilDate(year + 1, 1, 1); break;
      default: return { kind: 'invalid', reason: 'invalid-period' };
    }
  }
  return {
    kind: 'range',
    startDay: dayLabel(start),
    endDay: dayLabel(end - DAY),
    startMs: boundary(start),
    endExclusiveMs: boundary(end),
  };
}
