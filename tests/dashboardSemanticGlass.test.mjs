import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const dash=readFileSync('src/components/DashboardView.tsx','utf8');
const css=readFileSync('src/index.css','utf8').split('/* DASHBOARD-SEMANTIC-GLASS')[1];
const block=dash.slice(dash.indexOf('const dashboardBlock10='),dash.indexOf('const dashboardBlock11='));
for(const tone of ['amber','green','blue','purple','teal','orange','slate','red']){assert.ok(block.includes('data-indicator-tone="'+tone+'"'));assert.ok(css.includes('[data-indicator-tone="'+tone+'"]'));}
assert.equal((block.match(/className="ft-indicator-chip/g)||[]).length,4);
assert.ok(css.includes('--ft-indicator-alpha:var(--ft-live-glass-alpha,.92)'));
assert.ok(css.includes('var(--ft-dashboard-card-bg,#1b293d)'));
assert.ok(css.includes('background:#142236!important'));
assert.ok(css.includes('color:#fff!important;-webkit-text-fill-color:#fff!important'));
assert.ok(css.includes('backdrop-filter:none!important'));
assert.ok(css.includes('prefers-reduced-transparency:reduce'));
assert.doesNotMatch(block,/text-(?:amber|emerald|blue|purple|sky|slate)-\d+/);
const luminance=hex=>[1,3,5].map(i=>parseInt(hex.slice(i,i+2),16)/255).map(c=>c<=.04045?c/12.92:((c+.055)/1.055)**2.4).reduce((a,c,i)=>a+c*[.2126,.7152,.0722][i],0);
const contrast=(a,b)=>(Math.max(luminance(a),luminance(b))+.05)/(Math.min(luminance(a),luminance(b))+.05);
for(const [,ink,bg] of css.matchAll(/--ft-indicator-accent:(#[a-f0-9]{6});--ft-indicator-tone-bg:(#[a-f0-9]{6})/g)){assert.ok(contrast(ink,'#142236')>=4.5);assert.ok(contrast('#ffffff',bg)>=4.5);}
console.log('Indicadores semânticos, chips legíveis e transparência preservada (pares nominais; navegador pendente).');
