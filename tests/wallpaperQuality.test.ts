import assert from 'node:assert/strict';
import test from 'node:test';
import {DEFAULT_WALLPAPER,wallpaperSource,wallpaperWidth} from '../src/utils/wallpaperQuality.ts';
test('seleciona resolução pelo tamanho e densidade sem ultrapassar 4K',()=>{
 assert.equal(wallpaperWidth(1920,1080,1),1920);
 assert.equal(wallpaperWidth(2560,1440,1),2560);
 assert.equal(wallpaperWidth(3840,2160,1),3840);
 assert.equal(wallpaperWidth(1920,1080,2),3840);
 assert.equal(wallpaperWidth(768,432,1),960);
});
test('melhora fotos da galeria sem alterar preferências antigas, temas ou imagens locais',()=>{
 assert.match(wallpaperSource(undefined,3840),/w=3840&q=88$/);
 assert.match(wallpaperSource(DEFAULT_WALLPAPER,1440),/w=1440&q=88$/);
 for(const url of ['/seasonal/christmas.webp','data:image/webp;base64,AA==','https://example.org/test.webp']){
  assert.equal(wallpaperSource(url,3840),url);
 }
});
