import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';

const access=readFileSync('src/components/AccessGate.tsx','utf8');
const css=readFileSync('src/index.css','utf8');
const globe=readFileSync('src/components/holograms/HoloGlobe.tsx','utf8');

assert.match(access,/lg:pr-\[2%\]/,'Desktop login should move nearer to the right edge');
assert.match(access,/lg:w-\[min\(440px,36vw\)\]/,'Responsive form should reserve icon space');
assert.match(access,/left-\[34%\] top-1\/2 hidden w-\[27%\].*grid-cols-4/,'A grade decorativa permanece posicionada fora do formulário e oculta em telas pequenas');
assert.match(access,/<HoloGlobe size=\{440\}/,'Existing large globe must remain');
assert.match(globe,/flowtask-globo-rede-neural-loop\.webm/,'Keep rotating transparent hologram');

const start=css.indexOf('.ft-auth-scene .ft-login-panel.ft-auth-glass {');
const end=css.indexOf('}',start);
const panelRule=css.slice(start,end);
assert.match(panelRule,/rgba\(18,27,43,\.80\)/,'Use translucent background rather than an opaque panel');
assert.match(panelRule,/backdrop-filter:blur\(18px\)/,'Blur the image behind the panel for legibility');
assert.match(css,/\.ft-auth-scene \.ft-login-panel\.ft-auth-glass :is\(input,select,textarea\) \{\s*background:#111927 !important;/,
  'Keep dark opaque inputs so user-entered text remains legible');
for(const vw of [1024,1100,1250,1366,1920]){
 const iconsRight=vw*(.34+.27);
 const panelWidth=Math.min(440,vw*.36);
 const panelLeft=vw*.98-panelWidth;
 assert.ok(panelLeft-iconsRight>=8,`At ${vw}px icons must not overlap login; got gap ${panelLeft-iconsRight}px`);
}
console.log('Login form spacing, transparency, globe and responsive geometry OK');
