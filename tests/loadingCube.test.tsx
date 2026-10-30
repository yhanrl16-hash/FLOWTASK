import assert from 'node:assert/strict';
import React from 'react';
import {renderToStaticMarkup} from 'react-dom/server';
import {FlowtaskLoading} from '../src/components/FlowtaskLoading';
import {loadingCubePhase, LOADING_CUBE_CYCLE_MS, startLoadingCube} from '../src/utils/loadingCube';

// Repeats regardless of how long a network request remains pending.
for(const elapsed of [0,1700,5200,6900,8250]) {
 assert.deepEqual(loadingCubePhase(elapsed),loadingCubePhase(elapsed+LOADING_CUBE_CYCLE_MS*1000));
}
const final=loadingCubePhase(7400);
assert.equal(final.turns,12);assert.equal(final.front,1);assert.equal(final.clear,1);assert.equal(final.name,1);
assert.equal(loadingCubePhase(1000).name,0);
const markup=renderToStaticMarkup(<FlowtaskLoading/>);
assert.ok(markup.indexOf('ft-loading-cube-name')>markup.indexOf('</canvas>'));
assert.ok(markup.includes('FLOWTASK — carregando'));

let next=0,disconnected=0,removed=0;
const frames=new Map<number,FrameRequestCallback>();
Object.assign(globalThis,{
 requestAnimationFrame:(cb:FrameRequestCallback)=>{frames.set(++next,cb);return next;},
 cancelAnimationFrame:(id:number)=>frames.delete(id),
 ResizeObserver:class{observe(){}disconnect(){disconnected++;}},
 Image:class{onload=null;onerror=null;src='';},
 window:{devicePixelRatio:1,matchMedia:()=>({matches:false,addEventListener(){},removeEventListener(){removed++;}})}
});
const ctx=new Proxy({}, {get:()=>()=>{}}) as CanvasRenderingContext2D;
const canvas={clientWidth:280,width:0,height:0,getContext:()=>ctx} as unknown as HTMLCanvasElement;
const name={style:{}} as HTMLElement, fallback={hidden:true} as HTMLElement;
const stop=startLoadingCube(canvas,name,fallback);
function tick(now:number){const [id,cb]=[...frames.entries()][0];frames.delete(id);cb(now);}
tick(0);tick(7400);assert.equal(name.style.opacity,'1');
tick(8600);assert.equal(name.style.opacity,'0');assert.equal(frames.size,1);
// React unmount/StrictMode cleanup must stop all animation work and listeners.
stop();assert.equal(frames.size,0);assert.equal(disconnected,1);assert.equal(removed,1);
startLoadingCube({...canvas,getContext:()=>null} as unknown as HTMLCanvasElement,name,fallback)();
assert.equal(fallback.hidden,false);assert.equal(name.style.opacity,'1');
console.log('Loading cube: indefinite cycles, final reveal, name placement, cleanup and canvas fallback OK.');
