import assert from 'node:assert/strict';
import test from 'node:test';
import {readFileSync} from 'node:fs';
import {activeSeason, normalizeSeasonSettings} from '../src/utils/seasonalThemes.ts';

const at = (value: string, settings = {}) => activeSeason(new Date(value), settings);

test('troca à meia-noite de Brasília entre Natal, Ano-Novo e o visual padrão', () => {
  assert.equal(at('2026-12-01T02:59:59Z'), undefined);
  assert.equal(at('2026-12-01T03:00:00Z'), 'christmas');
  assert.equal(at('2026-12-27T02:59:59Z'), 'christmas');
  assert.equal(at('2026-12-27T03:00:00Z'), 'newYear');
  assert.equal(at('2027-01-02T02:59:59Z'), 'newYear');
  assert.equal(at('2027-01-02T03:00:00Z'), undefined);
});

test('calcula datas móveis a cada ano e mantém a Festa Junina em junho', () => {
  assert.equal(at('2026-02-17T12:00:00Z'), 'carnival');
  assert.equal(at('2027-02-09T12:00:00Z'), 'carnival');
  assert.equal(at('2027-02-10T12:00:00Z'), undefined);
  assert.equal(at('2026-04-05T12:00:00Z'), 'easter');
  assert.equal(at('2027-03-28T12:00:00Z'), 'easter');
  assert.equal(at('2027-06-24T12:00:00Z'), 'june');
});

test('aplica configurações compartilhadas, com prioridade para períodos personalizados', () => {
  const settings = normalizeSeasonSettings({
    christmas: false,
    newYear: {start: '2026-12-30', end: '2027-01-03'},
    june: {start: '2027-02-29', end: '2027-03-05'},
    internal: {start: '2026-06-12', end: '2026-06-12'},
  });
  assert.equal(settings.june, undefined);
  assert.equal(at('2026-12-25T12:00:00Z', settings), undefined);
  assert.equal(at('2026-12-27T12:00:00Z', settings), undefined);
  assert.equal(at('2027-01-03T12:00:00Z', settings), 'newYear');
  assert.equal(at('2026-06-12T12:00:00Z', settings), 'internal');
  assert.equal(at('2026-06-13T12:00:00Z', settings), 'june');
});

test('temas sazonais exclusivos do workspace autenticado, inclusive durante validacao e logout', () => {
  const gate = readFileSync('src/components/AccessGate.tsx', 'utf8');
  const css = readFileSync('src/index.css', 'utf8');
  const app = readFileSync('src/App.tsx', 'utf8');
  assert.doesNotMatch(gate, /useSeasonalAppearance|activeSeason|seasonalWallpaperUrl|data-season/);
  assert.match(gate, /useWallpaperSource\(visualTheme\.wallpaper\)/);
  assert.match(gate, /<FlowtaskLoading\s*\/>/);
  assert.doesNotMatch(css, /\.ft-auth-scene[^\n{]*\[data-season\]/);
  assert.match(css, /\.flowtask-app\[data-season\]/);
  assert.match(app, /<AccessGate><App key="authenticated-workspace"\/><\/AccessGate>/);
  assert.match(app, /useSeasonalAppearance\(currentUser\.id\)/);
  assert.match(app, /seasonalWallpaperUrl\(displayedSeason, import\.meta\.env\.BASE_URL\)/);
  assert.match(app, /data-season=\{displayedSeason\}/);
});
