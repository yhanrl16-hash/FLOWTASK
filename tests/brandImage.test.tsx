import assert from 'node:assert/strict';
import React from 'react';
import {renderToStaticMarkup} from 'react-dom/server';
import {
 BRAND_IMAGE_KEY,MAX_BRAND_FILE_BYTES,readBrandImage,saveBrandImage,clearBrandImage,
 validateBrandFile,validBrandDataUrl
} from '../src/utils/brandImage';
import {FlowtaskBrandMark} from '../src/components/FlowtaskBrandMark';
import {FlowtaskBrandSettings} from '../src/components/FlowtaskBrandSettings';

assert.doesNotThrow(()=>validateBrandFile({type:'image/png',size:5_000}));
assert.doesNotThrow(()=>validateBrandFile({type:'image/jpeg',size:20_000}));
assert.doesNotThrow(()=>validateBrandFile({type:'image/webp',size:20_000}));
for(const type of ['image/svg+xml','text/html','application/javascript','application/pdf']){
 assert.throws(()=>validateBrandFile({type,size:1_000}),type);
}
assert.throws(()=>validateBrandFile({type:'image/png',size:0}));
assert.throws(()=>validateBrandFile({type:'image/png',size:MAX_BRAND_FILE_BYTES+1}));
const png='data:image/png;base64,iVBORw0KGgo=';
assert.equal(validBrandDataUrl(png),true);
assert.equal(validBrandDataUrl('data:image/svg+xml;base64,PHN2Zz4='),false);
assert.equal(validBrandDataUrl('javascript:alert(1)'),false);

const memory=new Map<string,string>();
Object.defineProperty(globalThis,'localStorage',{configurable:true,value:{
 getItem:(key:string)=>memory.get(key)||null,
 setItem:(key:string,value:string)=>{memory.set(key,value);},
 removeItem:(key:string)=>{memory.delete(key);}
}});
const events:string[]=[];
Object.defineProperty(globalThis,'window',{configurable:true,value:{
 dispatchEvent:(event:Event)=>{events.push(event.type);return true;},
 addEventListener:()=>{},
 removeEventListener:()=>{}
}});
assert.equal(readBrandImage(),null);
saveBrandImage(png);
assert.equal(readBrandImage(),png);
assert.equal(memory.get(BRAND_IMAGE_KEY),png);
assert.ok(events.includes('flowtask:brand-image-changed'));
assert.throws(()=>saveBrandImage('data:image/svg+xml;base64,PHN2Zz4='));
const custom=renderToStaticMarkup(<FlowtaskBrandMark size="lg"/>);
assert.ok(custom.includes('flowtask-brand-animated'));
assert.ok(custom.includes('<img'));
clearBrandImage();
assert.equal(readBrandImage(),null);
const original=renderToStaticMarkup(<FlowtaskBrandMark/>);
assert.ok(original.includes('/favicon.svg?v=dynamic-fold-1'));
assert.ok(original.includes('flowtask-brand-fold'));
assert.ok(original.includes('<img'));
const modal=renderToStaticMarkup(<FlowtaskBrandSettings onClose={()=>{}}/>);
assert.ok(modal.includes('Selecionar imagem do PC'));
assert.ok(modal.includes('Restaurar ícone padrão'));
assert.ok(modal.includes('type="file"'));
console.log('Marca FLOWTASK: formatos permitidos, restrições, preferência local, animação e seleção do PC OK.');
