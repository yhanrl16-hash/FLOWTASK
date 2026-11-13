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
assert.ok(rule.includes('background:#17263b !important'),'Fundo escuro explícito, sem herdar card transparente');
assert.ok(rule.includes('color:#101e35 !important'),'Cabeçalho claro mantém texto escuro');
assert.ok(rule.includes('nth-child(even)'),'Linhas alternadas mantêm leitura');
assert.ok(rule.includes('color:#d7e5f6 !important'),'Texto secundário do responsável não pode ficar invisível');
assert.ok(rule.includes('opacity:1 !important'),'Nenhuma opacidade reduz a legibilidade');
assert.ok(css.indexOf('CONTRASTE OPERACIONAL — Âncora do tema Glassy.')>css.indexOf('True transparency: opacity controls'),
 'O contrato de contraste deve ter prioridade sobre o tema Glassy');
console.log('Contraste operacional: cabeçalhos claros, células claras em fundo escuro e responsáveis legíveis OK.');
