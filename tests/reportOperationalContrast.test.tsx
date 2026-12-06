import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';

const reports=readFileSync('src/components/ReportsView.tsx','utf8');
const css=readFileSync('src/index.css','utf8');
for(const heading of ['Gargalos por etapa','Processos há mais tempo na etapa atual']){
 const start=reports.indexOf(heading);
 assert.ok(start>0,'Quadro de relatório existe: '+heading);
 assert.ok(reports.slice(start-230,start).includes('ft-operational-table'),
  'Quadro tem tema de contraste próprio: '+heading);
}
assert.equal((reports.match(/className="ft-operational-table overflow-x-auto/g)||[]).length,2);
assert.equal((reports.match(/className="ft-operational-table-row border-t"/g)||[]).length,2);
assert.ok(reports.includes('ft-operational-table-muted block'),'Responsável também deve ter contraste adequado');
const rule=css.slice(css.indexOf('CONTRASTE OPERACIONAL — Âncora do tema Glassy.'));
assert.ok(rule.includes('.flowtask-app main .ft-operational-table tbody :is(td,span,strong,small,a)'),
 'O seletor protege todas as células e descendentes contra overrides globais');
assert.ok(rule.includes('color:#f8fafc !important')&&rule.includes('-webkit-text-fill-color:#f8fafc !important'),
 'Texto claro tem prioridade, mesmo quando cores globais do tema são importantes');
assert.ok(rule.includes('background:var(--ft-live-glass-row) !important'),'Fundo escuro vinculado à paleta');
assert.ok(rule.includes('color:#f8fafc !important'),'Cabeçalho translúcido mantém texto claro');
assert.ok(rule.includes('nth-child(even)'),'Linhas alternadas mantêm leitura');
assert.ok(rule.includes('color:#d7e5f6 !important'),'Texto secundário do responsável não pode ficar invisível');
assert.ok(rule.includes('opacity:1 !important'),'Nenhuma opacidade reduz a legibilidade');
assert.ok(css.indexOf('CONTRASTE OPERACIONAL — Âncora do tema Glassy.')>css.indexOf('True transparency: opacity controls'),
 'O contrato de contraste deve ter prioridade sobre o tema Glassy');
const management=css.slice(css.indexOf('Contraste dos painéis gerenciais do Relatório'));
assert.ok(reports.includes('ft-report-subtotals grid'), 'Subtotais recebem escopo de contraste');
assert.ok(reports.includes('ft-report-subtotal-card bg-white'), 'Quadros de subtotal com identificação própria');
assert.ok(reports.includes('ft-report-status-grid grid'), 'Indicadores de SLA recebem cores semânticas legíveis');
assert.ok(reports.includes('ft-report-methodology rounded-lg'), 'Metodologia não pode desaparecer sobre Glassy');
assert.ok(reports.includes('ft-report-details grid'), 'Indicadores de volume e tempo seguem contrato');
assert.ok(management.includes('.ft-report-subtotal-card :is(h3,span,strong,p,div)'), 'Nomes e subtotais precisam de texto branco explícito');
assert.ok(management.includes('.ft-report-methodology strong'), 'Legenda de metodologia permanece legível');
assert.ok(management.includes('color:#e2e8f0 !important'), 'Metodologia tem texto claro e opaco');
assert.ok(management.includes('color:#d4e4f6 !important'), 'Descrição secundária tem contraste');
assert.ok(management.includes('color:#fda4af !important'), 'Indicadores de risco preservam semântica');
assert.ok(management.includes('color:#fde68a !important'), 'Aviso de atraso histórico preserva semântica');
assert.ok(management.includes('color:#6ee7b7 !important'), 'Indicador de sucesso mantém cor de sucesso');
assert.ok(!management.includes('.flowtask-app main :is('), 'Correção não pode afetar todas as janelas');

// Remessas exibem dados pessoais e identificadores em fundo Glassy escuro.
// Nunca substituir os dados nem tornar nomes, obras ou datas invisíveis.
assert.ok(reports.includes('ft-report-archive bg-white'), 'Seção de remessa possui escopo dedicado');
assert.ok(reports.includes('ft-report-archive-table w-full'), 'A tabela de remessas aplica contraste dedicado');
assert.ok(reports.includes('{t.clientName}'), 'O nome do titular permanece na fonte canônica');
assert.ok(reports.includes('{t.enterprise} ({t.quadra}/{t.lote})'), 'Obra e lote mantêm seus dados');
const archiveRules=css.slice(css.indexOf('REMESSAS-ARCHIVE-CONTRAST'));
assert.ok(archiveRules.startsWith('REMESSAS-ARCHIVE-CONTRAST'), 'CSS de remessas existe');
assert.match(archiveRules,/\.ft-report-archive-table tbody td:is\(\.text-slate-900,\.text-slate-700,\.text-slate-600,\.text-slate-500\)/, 'Dados escuros legados ficam claros');
assert.match(archiveRules,/color:#e2e8f0 !important/, 'Células usam texto claro explícito');
assert.match(archiveRules,/\.ft-report-archive-table tbody td\.text-purple-800/, 'Número de processo mantém destaque acessível');
assert.match(archiveRules,/\.ft-report-archive-table tbody td span\.bg-purple-100/, 'Status não perde seu fundo contrastante');
assert.match(archiveRules,/\.ft-report-archive-table tbody td button\.text-indigo-600/, 'Guia individual mantém cor de link legível');
assert.match(archiveRules,/background:var(--ft-live-glass) !important/, 'Fundo das linhas não depende da opacidade da foto');
assert.match(archiveRules,/background:var(--ft-live-glass) !important/, 'Cabeçalho claro possui fundo independente');
assert.match(archiveRules,/-webkit-text-fill-color:#f8fafc !important/, 'Cabeçalho escuro e legível');

// Regressão: blocos brancos com texto branco e duração branca no card lavanda.
assert.ok(reports.includes('ft-report-volume-row flex items-center justify-between'), 'Setor e tipo recebem contrato de par fundo/texto');
assert.equal((reports.match(/ft-report-volume-row flex items-center justify-between/g)||[]).length,2,
 'Tanto setor quanto tipo devem usar a mesma regra');
assert.ok(reports.includes('ft-report-stage-duration font-mono'), 'Chip de tempo tem contraste próprio');
const volumeTime=css.slice(css.indexOf('REPORTS-VOLUME-TIME-PAIR'));
assert.ok(volumeTime.startsWith('REPORTS-VOLUME-TIME-PAIR'), 'Contrato de contraste para volumes/tempos existe');
assert.match(volumeTime,/\.ft-report-volume-row\s*\{[\s\S]*?background:#243750 !important;[\s\S]*?color:#f8fafc !important;/,
 'Linha de volume deve receber fundo escuro e tinta clara juntos');
assert.match(volumeTime,/\.ft-report-volume-row :is\(span,strong\)\s*\{[\s\S]*?-webkit-text-fill-color:#f8fafc !important;/,
 'Textos internos de setor/tipo não podem ficar escuros ou invisíveis');
assert.match(volumeTime,/\.ft-report-stage-duration\s*\{[\s\S]*?background:#e9e6ff !important;[\s\S]*?color:#312e81 !important;[\s\S]*?-webkit-text-fill-color:#312e81 !important;/,
 'Chip de tempo claro deve ter texto índigo escuro');
assert.ok(css.indexOf('REPORTS-VOLUME-TIME-PAIR')>css.indexOf('Contraste dos painéis gerenciais do Relatório'),
 'A correção precisa prevalecer sobre o contrato Glassy anterior');

console.log('Contraste operacional: cabeçalhos claros, células claras em fundo escuro e responsáveis legíveis OK.');
