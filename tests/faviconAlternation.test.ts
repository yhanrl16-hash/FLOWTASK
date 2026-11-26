import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';

const html=readFileSync('index.html','utf8');
const source=readFileSync('src/utils/faviconAnimation.ts','utf8');
assert.match(html,/<link rel="icon"[^>]*href="\/favicon\.svg\?v=flowtask-logo-2"/);
assert.match(source,/link\.href=custom\?\?originalHref/);
assert.match(source,/BRAND_IMAGE_CHANGED/);
assert.doesNotMatch(source,/favicon-cube|setInterval/);

assert.match(source,/ctx\.ellipse/);
assert.match(source,/frame===frames.length/);
assert.match(source,/reducedMotion\.matches\|\|document\.hidden/);
