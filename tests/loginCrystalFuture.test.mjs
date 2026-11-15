import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';

const access = readFileSync('src/components/AccessGate.tsx','utf8');
const css = readFileSync('src/index.css','utf8');
const globe = readFileSync('src/components/holograms/HoloGlobe.tsx','utf8');

assert.match(access,/ft-auth-scene ft-auth-crystal/, 'Crystal theme must be scoped to the login state only');
assert.match(access,/ft-crystal-globe[^\n]*<HoloGlobe size=\{440\}/, 'Keep the large 440px animated hologram');
assert.match(access,/ft-crystal-tiles/, 'Keep all holographic feature icons in glass cards');
assert.match(css,/\.ft-auth-scene\.ft-auth-crystal \{/, 'Do not restyle the whole application');
assert.match(css,/var\(--ft-wallpaper/, 'Preserve the selected login wallpaper as the photo source');
assert.match(css,/\.ft-auth-scene\.ft-auth-crystal \.ft-login-panel\.ft-auth-glass/, 'Login form should use isolated light colors');
assert.match(css,/\.ft-auth-scene\.ft-auth-crystal \.ft-login-panel\.ft-auth-glass :is\(input:not\(\[type="checkbox"\]\),select,textarea\)/, 'Preserve legible form controls');
assert.match(globe,/autoPlay[\s\S]*?loop[\s\S]*?muted[\s\S]*?playsInline/, 'Keep seamless silent autoplay');
assert.match(globe,/flowtask-globo-rede-neural-loop\.webm/, 'Keep transparent neural video');
assert.match(globe,/<svg/, 'Keep SVG fallback');
console.log('Crystal Future login theme preserves hologram, wallpaper and form contrast.');
