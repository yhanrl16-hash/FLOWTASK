import assert from 'node:assert/strict';
import {existsSync, readFileSync} from 'node:fs';

const component = readFileSync('src/components/holograms/HoloGlobe.tsx', 'utf8');
const generator = readFileSync('scripts/generate-holo-video.py', 'utf8');
const videoPath = 'public/media/flowtask-globo-rede-neural-loop.mp4';
const alphaVideoPath = 'public/media/flowtask-globo-rede-neural-loop.webm';

assert.match(component, /<video\b/, 'The sign-in globe should use the MP4 element');
for (const option of ['autoPlay', 'loop', 'muted', 'playsInline']) {
  assert.match(component, new RegExp('\\b' + option + '\\b'), 'Missing safe looping video option: ' + option);
}
assert.ok(component.includes('/media/flowtask-globo-rede-neural-loop.mp4'), 'The player must retain MP4 fallback');
assert.ok(component.includes('/media/flowtask-globo-rede-neural-loop.webm'), 'Transparent WebM must be served first');
assert.ok(component.indexOf('.webm') < component.indexOf('.mp4'), 'Transparent WebM must precede MP4');
assert.match(generator, /-pix_fmt", "yuva420p"/, 'WebM must preserve per-pixel alpha channel');
assert.match(generator, /alpha_proc\.stdin\.write\(rgba\.tobytes\(\)\)/, 'Generate a real alpha matte rather than a CSS-only mask');
assert.match(component, /onError=\{\(\) =>/, 'A missing media file must not blank the sign-in page');
assert.match(component, /<svg/, 'Keep the original SVG fallback');
assert.match(generator, /FRAMES = FPS \* 5/, 'Loop should be based on a complete phase');
assert.match(generator, /math\.tau \* frame_number \/ FRAMES/, 'Last frame must not duplicate the first frame');
if (existsSync(videoPath)) {
  assert.ok(readFileSync(videoPath).length > 1024, 'The MP4 asset must not be empty');
}
if (existsSync(alphaVideoPath)) {
  assert.ok(readFileSync(alphaVideoPath).length > 1024, 'The transparent WebM must not be empty');
}
console.log('HoloGlobe alpha WebM, MP4/SVG fallback, and seamless loop contracts OK');
