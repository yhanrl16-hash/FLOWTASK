import { readFileSync, writeFileSync } from 'node:fs';

// Compilações e testes não são lançamentos oficiais.
// Só incremente a versão quando houver aprovação explícita de release.
if (process.env.FLOWTASK_RELEASE_APPROVED !== 'true') {
  console.log('Versão oficial mantida: execução de teste/CI sem aprovação de lançamento.');
  process.exit(0);
}

const bump = process.argv[2] || 'patch';
if (!['patch', 'minor', 'major'].includes(bump)) throw new Error('Use patch, minor ou major');
const file = 'src/services/releaseNotes.ts';
const text = readFileSync(file, 'utf8');
const match = text.match(/export const APP_VERSION = '(\d+)\.(\d+)\.(\d+)'/);
if (!match) throw new Error('APP_VERSION inválida');
let [major, minor, patch] = match.slice(1).map(Number);
if (bump === 'major') { major++; minor = 0; patch = 0; }
else if (bump === 'minor') { minor++; patch = 0; }
else patch++;
const previous = match.slice(1).join('.');
const next = [major, minor, patch].join('.');
const date = new Intl.DateTimeFormat('pt-BR', { timeZone: 'America/Sao_Paulo' }).format(new Date());
const description = (process.env.RELEASE_DESCRIPTION || process.argv.slice(3).join(' ') || 'Atualização do FLOWTASK').replaceAll("'", '’');
const updated = text.replace(match[0], `export const APP_VERSION = '${next}'`)
  .replace('export const RELEASE_NOTES = [', `export const RELEASE_NOTES = [\n  { version: '${next}', date: '${date}', changes: [${JSON.stringify(description)}] },`);
writeFileSync(file, updated);
const pkg = JSON.parse(readFileSync('package.json', 'utf8'));
pkg.version = next;
writeFileSync('package.json', JSON.stringify(pkg, null, 2) + '\n');
console.log(`Versão ${previous} → ${next}`);
