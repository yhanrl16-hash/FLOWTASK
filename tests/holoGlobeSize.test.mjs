import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';

const login = readFileSync('src/components/AccessGate.tsx', 'utf8');
const globe = readFileSync('src/components/holograms/HoloGlobe.tsx', 'utf8');
const loading = readFileSync('src/components/FlowtaskLoading.tsx', 'utf8');
assert.match(login, /<HoloGlobe size=\{440\}\/>/, 'The sign-in globe should be larger than its former 320px size');
assert.match(login, /ft-login-globe[^\n]*aspect-square[^\n]*md:w-\[min\(440px,30vw\)\]/, 'The globe must stay square and fit its desktop column');
assert.match(globe, /maxWidth: '100%', maxHeight: '100%'/, 'The hologram needs to obey its responsive parent bounds');
assert.match(globe, /flowtask-globo-rede-neural-loop\.webm/, 'Keep the transparent globe video');
assert.match(globe, /<svg/, 'Keep fallback if video fails');
console.log('Responsive hologram size and transparency contracts OK');
