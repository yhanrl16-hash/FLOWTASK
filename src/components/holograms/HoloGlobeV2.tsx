import React,{useEffect,useRef} from 'react';
import {dots,grid,hubs,links,phase,project} from './globeV2Geometry';
const TAU=Math.PI*2;
type Props={ready:boolean;onReady:(ready:boolean)=>void;onUnavailable:()=>void};
const orbits=[[207,64,-.48],[205,76,.52],[187,104,-.92]] as const;
const particles=Array.from({length:36},(_,i)=>({x:12+(i*173.17)%488,y:12+(i*97.73)%488,phase:i*2.39996}));
function ring(c:CanvasRenderingContext2D,x:number,y:number,rx:number,ry:number,tilt:number,color:string,w=1,a=0,b=TAU){c.beginPath();c.ellipse(x,y,rx,ry,tilt,a,b);c.strokeStyle=color;c.lineWidth=w;c.stroke();}
function dot(c:CanvasRenderingContext2D,x:number,y:number,r:number,color:string|CanvasGradient){c.fillStyle=color;c.beginPath();c.arc(x,y,r,0,TAU);c.fill();}
function glow(c:CanvasRenderingContext2D,x:number,y:number,r:number,strength:number){const g=c.createRadialGradient(x,y,0,x,y,r);g.addColorStop(0,'rgba(68,255,118,'+strength+')');g.addColorStop(.2,'rgba(21,255,80,'+(strength*.42)+')');g.addColorStop(1,'rgba(0,255,70,0)');dot(c,x,y,r,g);}
function paint(c:CanvasRenderingContext2D,a:number,lowDetail:boolean){
 c.clearRect(0,0,512,512);c.lineCap='round';c.lineJoin='round';
 // No opaque background: wallpaper and original glass surfaces remain visible.
 glow(c,256,208,216,.1);
 for(const p of particles)dot(c,p.x,p.y+2*Math.sin(a+p.phase),1,'rgba(53,240,100,'+(.08+.16*(1+Math.sin(a+p.phase))/2)+')');
 for(const [rx,ry,tilt] of orbits)ring(c,256,208,rx,ry,tilt,'rgba(41,226,91,.27)',.8);
 // Batch wireframe strokes by depth to reduce rendering cost.
 const stride=lowDetail?4:2;
 c.beginPath();
 for(let k=0;k<grid.length;k+=(lowDetail?2:1)){
  const line=grid[k];let prev=project(line[0],a);
  for(let j=stride;j<line.length;j+=stride){const q=project(line[j],a);if(prev.z>0&&q.z>0){c.moveTo(prev.x,prev.y);c.lineTo(q.x,q.y);}prev=q;}
 }
 c.strokeStyle='rgba(49,243,99,.38)';c.lineWidth=.75;c.stroke();
 c.fillStyle='#5dff8f';
 for(let i=0;i<dots.length;i+=(lowDetail?3:2)){const q=project(dots[i],a);if(q.z<=0)continue;c.globalAlpha=.28+.5*q.z;const r=.85+.4*q.z;c.fillRect(q.x-r/2,q.y-r/2,r,r);}
 c.globalAlpha=1;
 ring(c,256,208,170,170,0,'rgba(31,255,78,.8)',1.7);c.shadowBlur=0;
 ring(c,256,208,174,174,0,'rgba(51,255,100,.25)',.8);
 const nodes=hubs.map(p=>project(p,a));
 for(const [i,j] of links){const p=nodes[i],q=nodes[j];if(p.z<=0||q.z<=0)continue;c.beginPath();c.moveTo(p.x,p.y);c.lineTo(q.x,q.y);c.strokeStyle='rgba(56,255,104,.56)';c.lineWidth=1;c.stroke();const t=(a/TAU+i*.17)%1;dot(c,p.x+(q.x-p.x)*t,p.y+(q.y-p.y)*t,1.5,'#b8ffcf');}
 nodes.forEach((p,i)=>{if(p.z<=0)return;if(!lowDetail)glow(c,p.x,p.y,12,.44+.2*Math.sin(2*a+i));dot(c,p.x,p.y,2.1,'#d0ffdc');const r=5+1.5*(1+Math.sin(2*a+i));ring(c,p.x,p.y,r,r,0,'rgba(111,255,156,.56)',.8);});
 orbits.forEach(([rx,ry,tilt],i)=>{const t=a*(i%2?-1:1)+i*2;ring(c,256,208,rx,ry,tilt,'rgba(38,255,80,.56)',1.2,t,t+1.45);const x=rx*Math.cos(t),y=ry*Math.sin(t),px=256+x*Math.cos(tilt)-y*Math.sin(tilt),py=208+x*Math.sin(tilt)+y*Math.cos(tilt);glow(c,px,py,10,.54);dot(c,px,py,2.2,'#b5ffd1');});
 // Projection cone and animated luminous pedestal.
 const beam=c.createLinearGradient(0,377,0,444);beam.addColorStop(0,'rgba(42,255,98,0)');beam.addColorStop(1,'rgba(42,255,98,.10)');c.fillStyle=beam;c.beginPath();c.moveTo(174,377);c.lineTo(338,377);c.lineTo(262,444);c.lineTo(250,444);c.closePath();c.fill();
 glow(c,256,444,50,.24);
 for(let i=0;i<5;i++){const rx=27+i*39,ry=6+i*6,t=a*(i%2?-1:1)+i*1.9;ring(c,256,444,rx,ry,0,'rgba(35,255,85,.35)',.8);ring(c,256,444,rx,ry,0,'rgba(58,255,108,.85)',2.1,t,t+.9);ring(c,256,444,rx,ry,0,'rgba(58,255,108,.85)',1.5,t+Math.PI,t+Math.PI+.8);c.shadowBlur=0;}
 glow(c,256,444,16,.65);dot(c,256,444,3.5,'#d1ffdf');
}
export function HoloGlobeV2({ready,onReady,onUnavailable}:Props){
 const ref=useRef<HTMLCanvasElement>(null);
 useEffect(()=>{
  const el=ref.current;if(!el)return;
  let c:CanvasRenderingContext2D|null=null;try{c=el.getContext('2d',{alpha:true});}catch{onUnavailable();return;}if(!c){onUnavailable();return;}const ctx=c;
  let frame=0,disposed=false,visible=true,last=-Infinity,announced=false,lowDetail=false,slowFrames=0;
  const start=performance.now(),motion=window.matchMedia('(prefers-reduced-motion: reduce)');
  const fail=()=>{disposed=true;cancelAnimationFrame(frame);onUnavailable();};
  function draw(t:number){const begin=performance.now();const side=Math.max(64,Math.min(lowDetail?320:448,Math.round(Math.max(el!.clientWidth,el!.clientHeight))));if(el!.width!==side||el!.height!==side){el!.width=side;el!.height=side;}ctx.setTransform(side/512,0,0,side/512,0,0);paint(ctx,motion.matches?0:phase(t-start),lowDetail);if(performance.now()-begin>18){if(++slowFrames>=3)lowDetail=true;}else slowFrames=0;if(!announced){announced=true;onReady(true);}}
  function tick(t:number){frame=0;if(disposed||!visible||document.hidden)return;try{if(t-last>=1000/(lowDetail?12:20)){draw(t);last=t;}}catch{fail();return;}if(!motion.matches)frame=requestAnimationFrame(tick);}
  function resume(){if(disposed)return;cancelAnimationFrame(frame);frame=0;last=-Infinity;if(visible&&!document.hidden)frame=requestAnimationFrame(tick);}
  const io=typeof IntersectionObserver!=='undefined'?new IntersectionObserver(es=>{visible=es.some(e=>e.isIntersecting);resume();}):null;
  const ro=typeof ResizeObserver!=='undefined'?new ResizeObserver(resume):null;
  try{draw(start);}catch{fail();}
  if(!disposed){io?.observe(el);ro?.observe(el);document.addEventListener('visibilitychange',resume);motion.addEventListener('change',resume);resume();}
  return()=>{disposed=true;cancelAnimationFrame(frame);io?.disconnect();ro?.disconnect();document.removeEventListener('visibilitychange',resume);motion.removeEventListener('change',resume);};
 },[onReady,onUnavailable]);
 return <canvas aria-hidden="true" ref={ref} className="absolute inset-0 h-full w-full pointer-events-none select-none" style={{opacity:ready?1:0,objectFit:'contain',transition:'opacity 250ms ease',pointerEvents:'none'}}/>;
}
