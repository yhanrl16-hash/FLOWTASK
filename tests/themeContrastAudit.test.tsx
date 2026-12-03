import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import React from 'react';
import {renderToStaticMarkup} from 'react-dom/server';
import {DEFAULT_LAYOUT_COLORS,LayoutThemeSettings} from '../src/components/LayoutThemeSettings';
import {auditThemeContrast,suggestAccessibleTheme} from '../src/utils/themeContrastAudit';
import {parseCssColor,contrastRatio} from '../src/utils/globalContrastGuard';

const custom={
 ...DEFAULT_LAYOUT_COLORS,
 sidebar:'#ffffff',sidebarText:'#ffffff',
 surface:'#ffffff',cardText:'#ffffff',topbarText:'#ffffff',
 primary:'#ffffff',buttonText:'#ffffff',settingsTabActiveText:'#ffffff',
 settingsTabBg:'#ffffff',settingsTabText:'#ffffff',
 inputBackground:'#ffffff',inputTextColor:'#ffffff',
 background:'#ffffff',fontColor:'#ffffff',mutedColor:'#ffffff',headingColor:'#ffffff',linkColor:'#ffffff',
};
const issues=auditThemeContrast(custom);
assert.ok(issues.length>=9,'Todas as combinações de branco sobre branco devem ser identificadas');
assert.ok(issues.some(x=>x.label==='Menu lateral'));
assert.ok(issues.some(x=>x.label==='Cartões e painéis (fundo sólido de referência)'));
assert.ok(issues.every(x=>x.ratio<4.5));
const fixed=suggestAccessibleTheme(custom);
assert.equal(fixed.surface,'#ffffff','Corrigir texto não pode mudar fundo personalizado');
assert.equal(fixed.sidebar,'#ffffff','Menu mantém cor escolhida pelo usuário');
assert.equal(fixed.primary,'#ffffff','Cor principal preservada');
assert.ok(auditThemeContrast(fixed).length===0,'Todas as combinações sólidas devem alcançar 4.5:1');
assert.equal(custom.cardText,'#ffffff','Não modificar a seleção original');
const dark={...DEFAULT_LAYOUT_COLORS,background:'#172438',fontColor:'#111827',inputBackground:'#172438',inputTextColor:'#111827'};
const darkFixed=suggestAccessibleTheme(dark);
assert.ok(auditThemeContrast(dark).some(x=>x.foregroundKey==='inputTextColor'));
assert.equal(darkFixed.inputTextColor,'#ffffff');
assert.equal(darkFixed.fontColor,'#ffffff');
assert.ok(contrastRatio(parseCssColor(darkFixed.fontColor)!,parseCssColor(darkFixed.background)!)>=4.5);
const markup=renderToStaticMarkup(<LayoutThemeSettings value={custom} preview={null} onPreview={()=>{}} onApply={()=>{}} onDiscard={()=>{}} compareSaved={false} onCompare={()=>{}}/>);
assert.match(markup,/Painel visual/);
assert.match(markup,/combinações insuficientes/);
assert.match(markup,/Verificar contraste/);
assert.match(markup,/Prévia em tempo real/);
const main=readFileSync('src/main.tsx','utf8');
const scanner=readFileSync('src/utils/globalContrastGuard.ts','utf8');
assert.match(main,/startGlobalContrastGuard\(\)/);
assert.match(scanner,/const STATIC_TEXT='h1,h2,h3,h4,h5,h6,p,th,td,li,label,legend,summary,caption,small,strong,span'/);
assert.match(scanner,/hasDirectText\(node\)/);
assert.match(scanner,/closest\(TEXT_CONTAINER_SKIP\)/);
assert.match(scanner,/css\.backgroundImage!=='none'/,'Fotos e gradientes não podem ter contraste presumido');
assert.match(scanner,/needsContrastCorrection\(text,bg\)/);
console.log('Auditoria global: branco/branco, escuro/escuro, WCAG 4.5:1, preferência preservada e textos estáticos OK.');
