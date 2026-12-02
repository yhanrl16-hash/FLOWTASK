import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const css=readFileSync('src/index.css','utf8');
const ops=readFileSync('src/components/OperationsCenter.css','utf8');
const app=readFileSync('src/App.tsx','utf8');
const contrastSection=css.slice(css.indexOf('/* Flow Intelligence: explicitly readable'),css.indexOf('/* Comentário jurídico:'));
assert.ok(contrastSection.length>0);
assert.ok(app.includes('ft-unified-main'));
assert.ok(app.includes('ft-unified-dashboard'));
assert.match(contrastSection,/main\.ft-unified-main \.ft-intelligence-view \.ft-intelligence-panel/);
assert.doesNotMatch(contrastSection,/main\.ft-unified-page/);
assert.match(contrastSection,/color: #d7e2f0 !important/);
assert.match(contrastSection,/rgba\(30,42,62,\.94\)/);
assert.match(ops,/var\(--ops-custom-bg,linear-gradient\(145deg,rgba\(30,42,62,\.94\),rgba\(15,23,42,\.92\)\)\)/);
assert.ok(ops.includes('color: var(--ops-custom-text,var(--ops-muted))'));
assert.ok(css.includes('opacity: var(--ft-globe-opacity,.34) !important;'));
assert.ok(css.includes('var(--ft-globe-contrast,1.16)'));
// Contrast for the default analytical surfaces against even a white backdrop.
// This is a palette check, not a browser rendering or accessibility audit.
const luminance=(rgb:number[])=>rgb.map(v=>v/255).map(v=>v<=.04045?v/12.92:((v+.055)/1.055)**2.4).reduce((a,v,i)=>a+v*[.2126,.7152,.0722][i],0);
const blend=(rgb:number[],alpha:number)=>rgb.map(v=>v*alpha+255*(1-alpha));
for(const surface of [blend([30,42,62],.94),blend([15,23,42],.92)]){
 const ratio=(luminance([215,226,240])+.05)/(luminance(surface)+.05);
 assert.ok(ratio>=4.5,'Default muted text contrast '+ratio);
}
console.log('Glassy: escopo compartilhado, proteção das superfícies e contraste nominal verificados.');
