import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const css=readFileSync('src/index.css','utf8');
const rules=css.slice(css.indexOf('/* PAYMENT-ROW-STATE:'));
for(const [state,expected] of [['cleared','rgb(28 62 46 / var(--ft-live-glass-alpha,.92))'],['pending','rgb(65 36 42 / var(--ft-live-glass-alpha,.92))'],['canceled','rgb(44 55 70 / var(--ft-live-glass-alpha,.92))']]){
 const row=rules.split('\n').find(line=>line.includes('data-payment-row-state="'+state+'"'));
 assert.ok(row?.includes(expected),'A linha deve usar somente um realce translúcido: '+state);
 assert.ok(row?.includes('> td'),'Cor aplicada a toda a linha');
}
console.log('Payment rows: subtle translucent semantic colors.');
