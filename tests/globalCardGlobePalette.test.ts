import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {globeTintMatrix,isOriginalGlobeRGB} from '../src/utils/globeTint';
import {DESIGN_RANGES} from '../src/utils/designStudioThemes';
const matrix=globeTintMatrix([255,0,0]).split(' ').map(Number);
assert.equal(matrix.length,20);assert.deepEqual(matrix.slice(5,15),Array(10).fill(0));assert.deepEqual(matrix.slice(15),[0,0,0,1,0]);
assert.ok(isOriginalGlobeRGB([34,197,94]));assert.ok(!isOriginalGlobeRGB([0,0,255]));
assert.deepEqual(DESIGN_RANGES.find(r=>r[0]==='cardOpacity')?.slice(2,4),[0,100]);
for(const k of ['globeRed','globeGreen','globeBlue'])assert.deepEqual(DESIGN_RANGES.find(r=>r[0]===k)?.slice(2,4),[0,255]);
const app=readFileSync('src/App.tsx','utf8'),css=readFileSync('src/index.css','utf8'),globe=readFileSync('src/components/holograms/HoloGlobe.tsx','utf8');
assert.match(app,/<NavigationPageHeader onOpenAppearance/);assert.match(app,/onOpenAppearance=\{\(\)=>setCardPaletteOpen\(true\)\}/);
assert.ok(app.includes('appearanceControl={transparencyControl}')&&app.includes('rgb={[layoutColors.globeRed'));
assert.ok(css.includes('/* CARD-TRANSPARENCY')&&css.includes('var(--ops-custom-bg,var(--ft-surface'));
assert.ok(globe.includes('globeTintMatrix(rgb)')&&globe.includes('[svgOnly,videoUnavailable]'));
assert.doesNotMatch(globe,/currentTime\s*=|\.load\(\)|<HoloGlobeV2/);
console.log('Global palette: card transparency, RGB alpha, persistent player.');

// The live preview must not make the underlying page inert.
const palette=readFileSync('src/components/CardTransparencyControl.tsx','utf8');
assert.match(palette,/\bel\.show\(\)/);
assert.doesNotMatch(palette,/\.showModal\(/);
assert.ok(palette.includes('aria-modal={false}')&&palette.includes('overflow-y-auto')&&palette.includes('overscroll-contain'));
assert.ok(palette.includes("e.key==='Escape'")&&palette.includes('preventScroll:true'));
