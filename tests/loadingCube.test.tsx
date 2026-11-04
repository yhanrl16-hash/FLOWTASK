import assert from 'node:assert/strict';
import React from 'react';
import {renderToStaticMarkup} from 'react-dom/server';
import {FlowtaskLoading} from '../src/components/FlowtaskLoading';
import {loadingCubePhase, LOADING_CUBE_CYCLE_MS, LOADING_CUBE_VISUAL_SCALE, startLoadingCube} from '../src/utils/loadingCube';

// The old reveal/fade boundaries must now remain opaque and keep turning.
for(const elapsed of [1700,3600,5200,6900,8250,8500,3600000]) {
 const phase=loadingCubePhase(elapsed);
 assert.equal(phase.opacity,1);
 assert.equal(phase.name,1);
 assert.ok(loadingCubePhase(elapsed+300).turns>phase.turns);
 assert.ok(Math.abs(loadingCubePhase(elapsed+LOADING_CUBE_CYCLE_MS).turns-phase.turns-12)<1e-9);
}
assert.equal(LOADING_CUBE_VISUAL_SCALE,0.75,'O cubo deve ser 25% menor em ambas as telas');
const markup=renderToStaticMarkup(<FlowtaskLoading/>);
assert.match(markup,/width="129" height="129"/,'O cubo de fallback também deve ser proporcionalmente menor');
assert.ok(markup.indexOf('ft-loading-cube-name')>markup.indexOf('</canvas>'));
assert.ok(markup.includes('FLOWTASK — carregando'));
assert.ok(!markup.includes('favicon'));

let next=0,disconnected=0,removed=0,reduced=false,images=0;
const frames=new Map<number,FrameRequestCallback>();
Object.assign(globalThis,{
 requestAnimationFrame:(cb:FrameRequestCallback)=>{frames.set(++next,cb);return next;},
 cancelAnimationFrame:(id:number)=>frames.delete(id),
 ResizeObserver:class{observe(){}disconnect(){disconnected++;}},
 Image:class{constructor(){images++;}},
 window:{devicePixelRatio:1,matchMedia:()=>({matches:reduced,addEventListener(){},removeEventListener(){removed++;}})}
});
let points:number[][]=[];
const ctx=new Proxy({}, {get:(_target,key)=>{
 if(key==='drawImage')return ()=>assert.fail('The cube must never draw the favicon');
 if(key==='moveTo'||key==='lineTo')return (x:number,y:number)=>points.push([x,y]);
 return ()=>{};
}}) as CanvasRenderingContext2D;
const canvas={clientWidth:280,width:0,height:0,getContext:()=>ctx} as unknown as HTMLCanvasElement;
const name={style:{}} as HTMLElement, fallback={hidden:true} as HTMLElement;
const stop=startLoadingCube(canvas,name,fallback);
function tick(now:number){points=[];const [id,cb]=[...frames.entries()][0];frames.delete(id);cb(now);return JSON.stringify(points);}
tick(0);
const before=tick(7400), after=tick(7550);
assert.notEqual(before,after,'Face geometry must keep moving during the former logo reveal');
tick(8600);assert.equal(name.style.opacity,'1');assert.equal(frames.size,1);
assert.equal(images,0);
// Unmount must stop all animation work and listeners.
stop();assert.equal(frames.size,0);assert.equal(disconnected,1);assert.equal(removed,1);
reduced=true;
const stopReduced=startLoadingCube(canvas,name,fallback);
tick(0);assert.equal(frames.size,0);assert.equal(name.style.opacity,'1');
stopReduced();
startLoadingCube({...canvas,getContext:()=>null} as unknown as HTMLCanvasElement,name,fallback)();
assert.equal(fallback.hidden,false);assert.equal(name.style.opacity,'1');
console.log('Loading cube: continuous scrambling, no favicon, reduced motion, cleanup and fallback OK.');
