import assert from 'node:assert/strict';
import test from 'node:test';
import {readFileSync} from 'node:fs';
import {CORPORATE_WALLPAPERS} from '../src/utils/corporateWallpapers';
import {wallpaperSource} from '../src/utils/wallpaperQuality';
import {validRemoteWallpaper,normalizeWallpaperCredit,providerOrder,searchWithFallback,type ProviderPhoto} from '../src/utils/wallpaperProviders';
const url='https://images.unsplash.com/photo-123456-abcdef?ixid=test';
const photo:ProviderPhoto={id:'test',provider:'unsplash',wallpaper:url,thumbnail:url,title:'Office',photographer:'Test author',page:'https://unsplash.com/photos/test',license:'Unsplash License'};
test('automatic fallback uses no-key providers first and preserves provenance',async()=>{
 assert.deepEqual(providerOrder('auto'),['openverse','wikimedia','unsplash','pexels']);
 assert.deepEqual(providerOrder('pexels'),['pexels','openverse','wikimedia','unsplash']);
 const calls:string[]=[];
 const result=await searchWithFallback('auto',async p=>{calls.push(p);if(p==='openverse')throw Error('network');return p==='wikimedia'?{photos:[],hasNext:false}:{photos:[photo],hasNext:true};});
 assert.deepEqual(calls,['openverse','wikimedia','unsplash']);assert.equal(result.provider,'unsplash');assert.equal(result.attempts.length,2);
 const unavailable=await searchWithFallback('auto',async()=>{throw Error('unavailable');});assert.equal(unavailable.provider,null);assert.equal(unavailable.attempts.length,4);
});
test('strict image URL allowlist and attribution linked to selected image',()=>{
 assert.ok(validRemoteWallpaper(url));assert.ok(validRemoteWallpaper('https://upload.wikimedia.org/wikipedia/commons/a/ab/Test.jpg'));
 assert.ok(!validRemoteWallpaper('https://images.unsplash.com.evil.example/photo-123-abcdef'));assert.ok(!validRemoteWallpaper('javascript:alert(1)'));
 assert.ok(!validRemoteWallpaper('https://images.unsplash.com/photo-123-abcdef?x="bad"'));
 assert.ok(normalizeWallpaperCredit(photo,url));assert.equal(normalizeWallpaperCredit(photo,'https://images.unsplash.com/photo-456-abcdef'),undefined);
});
test('corporate gallery preserves adaptive sizing and Unsplash selection tracking',()=>{
 assert.equal(CORPORATE_WALLPAPERS.length,10);
 assert.equal(new Set(CORPORATE_WALLPAPERS.map(p=>p.url)).size,10);
 for(const p of CORPORATE_WALLPAPERS){assert.ok(validRemoteWallpaper(p.url));assert.match(wallpaperSource(p.url,480),/w=480&q=88$/);assert.ok(p.author);}
 const backend=readFileSync('functions/unsplashWallpapers.js','utf8');assert.ok(backend.includes("defineSecret('UNSPLASH_ACCESS_KEY')")&&backend.includes('download_location')&&backend.includes('await get(d.url)'));
 const gallery=readFileSync('src/components/PexelsWallpaperGallery.tsx','utf8');assert.ok(gallery.includes('searchWithFallback')&&gallery.includes('selectUnsplashWallpaper')&&gallery.includes('searchPexelsWallpapers'));
});
