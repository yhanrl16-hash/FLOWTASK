import assert from 'node:assert/strict';
import {existsSync, readFileSync} from 'node:fs';

const component = readFileSync('src/components/holograms/HoloGlobe.tsx', 'utf8');
const generator = readFileSync('scripts/generate-holo-video.py', 'utf8');
const videoPath = 'public/media/flowtask-globo-rede-neural-loop.mp4';

assert.match(component, /<video\b/, 'The sign-in globe should use the MP4 element');
for (const option of ['autoPlay', 'loop', 'muted', 'playsInline']) {
  assert.match(component, new RegExp('\\b' + option + '\\b'), 'Missing safe looping video option: ' + option);
}
assert.ok(component.includes('/media/flowtask-globo-rede-neural-loop.mp4'), 'The player must target Vite public media');
assert.match(component, /onError=\{\(\) =>/, 'A missing media file must not blank the sign-in page');
assert.match(component, /<svg/, 'Keep the original SVG fallback');
assert.match(component, /mixBlendMode: "screen"/, 'Hologram must complement the wallpaper without a black video rectangle');
assert.match(component, /maskImage: "radial-gradient/, 'Feather the edges into the existing image');
assert.match(generator, /FRAMES = FPS \* 5/, 'Loop should be based on a complete phase');
assert.match(generator, /math\.tau \* frame_number \/ FRAMES/, 'Last frame must not duplicate the first frame');
if (existsSync(videoPath)) {
  assert.ok(readFileSync(videoPath).length > 1024, 'The MP4 asset must not be empty');
}
console.log('HoloGlobe MP4 playback, SVG fallback, and modulo-loop contracts OK');
