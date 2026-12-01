export const SEASONS = {
  christmas: {label: 'Natal', symbol: '🎄'},
  newYear: {label: 'Ano-Novo', symbol: '✨'},
  carnival: {label: 'Carnaval', symbol: '🎭'},
  easter: {label: 'Páscoa', symbol: '🐣'},
  june: {label: 'Festa Junina', symbol: '🎏'},
  internal: {label: 'Evento interno da FIX', symbol: '🎉'},
} as const;

export type Season = keyof typeof SEASONS;
export type SeasonPeriod = {start: string; end: string};
export type SeasonSettings = Partial<Record<Season, false | SeasonPeriod>>;
export const SEASON_IDS = Object.keys(SEASONS) as Season[];

const civilDate = new Intl.DateTimeFormat('sv-SE', {
  timeZone: 'America/Sao_Paulo', year: 'numeric', month: '2-digit', day: '2-digit',
});
const isoDay = (date: Date) => date.toISOString().slice(0, 10);

function validDay(value: unknown): value is string {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const date = new Date(value + 'T00:00:00Z');
  return Number.isFinite(date.getTime()) && isoDay(date) === value;
}

export function validSeasonPeriod(value: unknown): value is SeasonPeriod {
  if (!value || typeof value !== 'object') return false;
  const {start, end} = value as Record<string, unknown>;
  return validDay(start) && validDay(end) && start <= end;
}

export function normalizeSeasonSettings(value: unknown): SeasonSettings {
  const settings: SeasonSettings = {};
  if (!value || typeof value !== 'object') return settings;
  for (const id of SEASON_IDS) {
    const rule = (value as Record<string, unknown>)[id];
    if (rule === false) settings[id] = false;
    else if (validSeasonPeriod(rule)) settings[id] = {start: rule.start, end: rule.end};
  }
  return settings;
}

// Computus gregoriano, calculado em UTC para somar dias civis sem depender do navegador.
function easterSunday(year: number) {
  const golden = year % 19;
  const century = Math.floor(year / 100);
  const remainder = year % 100;
  const correction = Math.floor((century + 8) / 25);
  const moon = (19 * golden + century - Math.floor(century / 4) - Math.floor((century - correction + 1) / 3) + 15) % 30;
  const weekday = (32 + 2 * (century % 4) + 2 * Math.floor(remainder / 4) - moon - remainder % 4) % 7;
  const adjustment = Math.floor((golden + 11 * moon + 22 * weekday) / 451);
  const offset = moon + weekday - 7 * adjustment + 114;
  return Date.UTC(year, Math.floor(offset / 31) - 1, offset % 31 + 1);
}

function defaultPeriod(id: Season, year: number, day: string): SeasonPeriod | undefined {
  switch (id) {
    case 'christmas': return {start: year + '-12-01', end: year + '-12-26'};
    case 'newYear': {
      const startYear = day.slice(5) === '01-01' ? year - 1 : year;
      return {start: startYear + '-12-27', end: (startYear + 1) + '-01-01'};
    }
    case 'june': return {start: year + '-06-01', end: year + '-06-30'};
    case 'carnival':
    case 'easter': {
      const easter = easterSunday(year);
      const offsetDay = (offset: number) => isoDay(new Date(easter + offset * 86400000));
      return id === 'carnival'
        ? {start: offsetDay(-50), end: offsetDay(-47)}
        : {start: offsetDay(-7), end: offsetDay(0)};
    }
  }
}

export function activeSeason(now: Date, settings: SeasonSettings): Season | undefined {
  const day = civilDate.format(now);
  const year = Number(day.slice(0, 4));
  // Períodos definidos pelo administrador têm prioridade sobre as datas padrão.
  for (const id of SEASON_IDS) {
    const period = settings[id];
    if (period && day >= period.start && day <= period.end) return id;
  }
  return SEASON_IDS.find(id => {
    if (settings[id] !== undefined) return false;
    const period = defaultPeriod(id, year, day);
    return period && day >= period.start && day <= period.end;
  });
}

export function seasonalWallpaperUrl(season: Season | undefined, baseUrl: string) {
  return season ? `${baseUrl}seasonal/${season}.webp` : undefined;
}
