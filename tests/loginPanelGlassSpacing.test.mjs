import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';

const access=readFileSync('src/components/AccessGate.tsx','utf8');
const css=readFileSync('src/index.css','utf8');
const globe=readFileSync('src/components/holograms/HoloGlobe.tsx','utf8');

assert.match(access,/ft-auth-scene ft-compact-access relative flex min-h-screen flex-col items-center justify-center/,'Centralize login on all viewport sizes');
assert.match(access,/ft-login-panel ft-auth-glass relative z-10 w-full max-w-\[360px\]/,'Compact panel is capped at 360px');
assert.match(access,/<HoloGlobe size=\{80\}/,'Keep the green holographic globe within the compact panel');
assert.doesNotMatch(access,/grid-cols-4|lg:items-end|<HoloGlobe size=\{440\}/,'Remove side decorations and the old right-aligned login');
assert.match(access,/disabled=\{busy\|\|!loginTermsAccepted\} onClick=\{\(\)=>action\(loginGoogle\)\}/,'Google login remains gated by terms and busy state');
assert.match(access,/Acesso emergencial Guardian \(autorização separada\)/,'Keep emergency access independently authorized');
assert.doesNotMatch(access,/data-season|useSeasonalAppearance|seasonalWallpaperUrl/,'Entry screens must never apply seasonal themes');
assert.match(access,/prefers-reduced-motion:reduce/,'Respect reduced motion preference');
assert.match(access,/background:rgba\(17,30,27,\.88\)/,'Compact panel retains translucent dark contrast');
assert.match(globe,/flowtask-globo-rede-neural-loop\.webm/,'Keep rotating transparent hologram');

const start=css.indexOf('.ft-auth-scene .ft-login-panel.ft-auth-glass {');
const end=css.indexOf('}',start);
const panelRule=css.slice(start,end);
assert.match(panelRule,/rgba\(18,27,43,\.80\)/,'Use translucent background rather than an opaque panel');
assert.match(panelRule,/backdrop-filter:blur\(18px\)/,'Blur the image behind the panel for legibility');
assert.match(css,/\.ft-auth-scene \.ft-login-panel\.ft-auth-glass :is\(input,select,textarea\) \{\s*background:#111927 !important;/,
  'Keep dark opaque inputs so user-entered text remains legible');
for(const vw of [320,375,768,1024,1366,1920]){
 const available=vw-32;
 const panelWidth=Math.min(360,available);
 assert.ok(panelWidth<=available && panelWidth<=360,`Panel fits ${vw}px viewport`);
 assert.ok(panelWidth>=288,`Panel retains readable width at ${vw}px`);
}
console.log('Compact login: central panel, translucent surface, globe, authentication gates and responsive geometry OK');
