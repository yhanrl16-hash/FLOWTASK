import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {
 parseCssColor,compositeColor,contrastRatio,needsContrastCorrection,readableInk,MIN_FORM_CONTRAST,
} from '../src/utils/globalContrastGuard';

const rgb=(value:string)=>{const color=parseCssColor(value);assert.ok(color,'Cor CSS inválida: '+value);return color;};
assert.equal(MIN_FORM_CONTRAST,4.5);
assert.equal(Math.round(contrastRatio(rgb('#ffffff'),rgb('#000000'))),21);
assert.equal(readableInk(rgb('#ffffff')),'#101827','Texto escuro sobre fundo branco');
assert.equal(readableInk(rgb('#000000')),'#ffffff','Texto branco sobre fundo escuro');
assert.equal(readableInk(rgb('#fde68a')),'#101827','O papel amarelo requer tinta escura');
assert.equal(readableInk(rgb('#172438')),'#ffffff','Campo escuro requer texto claro');
assert.equal(needsContrastCorrection(rgb('#ffffff'),rgb('#ffffff')),true);
assert.equal(needsContrastCorrection(rgb('#111827'),rgb('#fde68a')),false);
assert.equal(needsContrastCorrection(rgb('#ffffff'),rgb('#172438')),false);
assert.equal(needsContrastCorrection(rgb('rgba(255,255,255,0.1)'),rgb('#ffffff')),false,
 'Cores translúcidas não devem ser alteradas às cegas');
assert.equal(rgb('rgb(255 255 255 / 0.8)').a,0.8);
assert.deepEqual(rgb('#ff000080'),{r:255,g:0,b:0,a:128/255});
const midpoint=compositeColor(rgb('rgba(0,0,0,.5)'),rgb('#ffffff'));
assert.ok(midpoint.r>125&&midpoint.r<130);
assert.equal(rgb('transparent').a,0);
assert.equal(parseCssColor('linear-gradient(red,blue)'),null,'Gradientes precisam de inspeção visual');
assert.equal(parseCssColor('not-a-color'),null);
const main=readFileSync('src/main.tsx','utf8');
assert.match(main,/startGlobalContrastGuard\(\)/,'Proteção precisa estar ativa em todas as abas');
const source=readFileSync('src/utils/globalContrastGuard.ts','utf8');
assert.match(source,/MutationObserver/,'Deve analisar formulários criados dinamicamente');
assert.match(source,/if\(css\.backgroundImage!=='none'\)return null/,'Não presumir o fundo de imagens e gradientes');
assert.match(source,/node\.style\.setProperty\('color',desired,'important'\)/);
assert.match(source,/original\.delete\(node\)/,'A correção deve poder ser revertida');
console.log('Modo Corrente: contraste WCAG AA, notas claras e campos escuros e análise global segura OK.');
