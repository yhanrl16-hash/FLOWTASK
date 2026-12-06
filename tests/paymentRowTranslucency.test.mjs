import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const css=readFileSync('src/index.css','utf8');
const rules=css.slice(css.indexOf('/* PAYMENT-ROW-STATE:'));
for(const [state,expected] of [['cleared','rgba(34,197,94,.16)'],['pending','rgba(239,68,68,.13)'],['canceled','rgba(148,163,184,.09)']]){
 const row=rules.split('\n').find(line=>line.includes('data-payment-row-state="'+state+'"'));
 assert.ok(row?.includes(expected),'A linha deve usar somente um realce translúcido: '+state);
 assert.ok(row?.includes('> td'),'Cor aplicada a toda a linha');
}
console.log('Payment rows: subtle translucent semantic colors.');
