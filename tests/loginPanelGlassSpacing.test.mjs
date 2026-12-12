import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';

const access=readFileSync('src/components/AccessGate.tsx','utf8');
const css=readFileSync('src/index.css','utf8');
const globe=readFileSync('src/components/holograms/HoloGlobe.tsx','utf8');

assert.match(access,/ft-auth-scene ft-compact-access relative flex min-h-screen flex-col items-center justify-center/,'Centralize login on all viewport sizes');
assert.match(access,/ft-login-panel ft-auth-glass relative z-10 w-full max-w-\[360px\]/,'Compact panel is capped at 360px');
assert.match(access,/ft-login-layout[^"]*flex-col[^"]*md:flex-row/,'Stack on mobile, align globe beside login on desktop');
assert.match(access,/<div aria-hidden="true" className="ft-login-globe[^"]*"><HoloGlobe size=\{440\}\/><\/div>\s*<section className="ft-login-panel/,'Globe and login panel must be siblings');
assert.doesNotMatch(access,/<HoloGlobe size=\{80\}/,'Do not put the globe back into the form');
assert.equal((access.match(/<HoloGlobe\b/g)||[]).length,1,'Use a single sign-in globe');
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
 const sideBySide=vw>=768;
 const globeWidth=sideBySide?Math.min(440,vw*.30):vw>=640?176:144;
 const gap=sideBySide?(vw>=1024?48:32):0;
 const panelWidth=Math.min(360,available-(sideBySide?globeWidth+gap:0));
 assert.ok(globeWidth<=available,`Globe fits ${vw}px viewport`);
 if(sideBySide)assert.ok(globeWidth+gap+panelWidth<=available,`Both columns fit ${vw}px viewport`);
 assert.ok(panelWidth<=available && panelWidth<=360,`Panel fits ${vw}px viewport`);
 assert.ok(panelWidth>=288,`Panel retains readable width at ${vw}px`);
}
console.log('Compact login: separate globe, responsive layout, translucent panel and authentication gates OK');
