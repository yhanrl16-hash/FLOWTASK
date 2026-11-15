import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';

const app=readFileSync('src/App.tsx','utf8');
const css=readFileSync('src/index.css','utf8');
const globe=readFileSync('src/components/holograms/HoloGlobe.tsx','utf8');
const start=app.indexOf('<main className={`ft-unified-main');
const bg=app.indexOf('ft-app-hologram-background',start);
const fg=app.indexOf('ft-app-foreground',bg);
const end=app.indexOf('</main>',fg);
assert.ok(start>=0&&bg>start&&fg>bg&&end>fg,'Globe must render before workspace content inside the main element');
assert.match(app,/pointer-events-none fixed inset-y-16/,'Animated background may never intercept clicks');
assert.match(app,/aria-hidden="true"[\s\S]*?<HoloGlobe size=\{620\}/,'Use the existing animated hologram behind content');
assert.ok(app.includes('opacity-30'),'Globe opacity must not compete with foreground text');
assert.match(css,/\.ft-app-foreground[\s\S]*?z-index:1;/,'Workspace windows stay in front of hologram');
assert.match(css,/\.ft-app-foreground \.ft-glass-dashboard \{[\s\S]*?background-image:none !important;/,
 'Dashboard photo must not hide the backdrop hologram');
assert.match(css,/prefers-reduced-motion:reduce[\s\S]*?\.ft-app-hologram-background \{[\s\S]*?display:none;/,
 'Ambient decoration must respect reduced motion');
assert.match(globe,/flowtask-globo-rede-neural-loop\.webm/,'Reuse real transparency');
assert.match(globe,/autoPlay[\s\S]*?loop[\s\S]*?muted[\s\S]*?playsInline/,'Keep continuous silent rotation');
assert.equal((app.match(/<HoloGlobe size=\{620\}/g)||[]).length,1,'Exactly one ambient globe');
console.log('Globo do ambiente: camada atrás das janelas, interação segura, transparência e loop OK.');
