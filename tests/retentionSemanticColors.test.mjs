import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {contrastRatio,parseCssColor} from '../src/utils/globalContrastGuard.ts';

const css=readFileSync('src/index.css','utf8');
const component=readFileSync('src/components/AdditionalRetentionFields.tsx','utf8');
const scoped=css.slice(css.indexOf('/* RETENTION-SEMANTIC-COLORS'));
assert.ok(scoped.startsWith('/* RETENTION-SEMANTIC-COLORS'));
const colors=new Set();
for(const tone of ['percentage','deduction','balance']){
 const rule=scoped.match(new RegExp('\\[data-retention-tone="'+tone+'"\\] \\{([^}]+)\\}'))?.[1];
 assert.ok(rule,'Tom registrado: '+tone);
 const bg=parseCssColor(rule.match(/--ft-retention-tone-bg:(#[0-9a-f]{6})/)?.[1]||'');
 const ink=parseCssColor(rule.match(/--ft-retention-tone-ink:(#[0-9a-f]{6})/)?.[1]||'');
 assert.ok(bg&&ink);
 assert.equal(bg.a,1,'Fundo sólido independente do papel de parede');
 assert.ok(contrastRatio(bg,ink)>=4.5,'Contraste AA para '+tone);
 colors.add(JSON.stringify(ink));
}
assert.equal(colors.size,3,'As três informações têm cores distintas');
assert.ok(scoped.includes('background:var(--ft-retention-tone-bg)!important'));
assert.ok(scoped.includes('-webkit-text-fill-color:var(--ft-retention-tone-ink)!important'));
assert.match(component,/data-retention-tone="percentage"[^>]*>\+ Adicionar percentual de retenção/);
assert.match(component,/data-retention-tone="deduction"[^>]*>\+ Adicionar desconto em reais/);
assert.match(component,/data-retention-tone=\{remainingAmount<0\?'deduction':'balance'\}/);
assert.ok(component.includes('Math.round(((paidAmount??totalPaid)-amount)*100)/100'));
assert.ok(component.includes("formatRetentionPercentage(equivalent)+'%'"));
assert.ok(component.includes('money(amount)'));
assert.ok(component.includes('money(remainingAmount)'));
console.log('Retenções: cores distintas, contraste AA, saldo negativo identificado e expressões de cálculo preservadas.');
