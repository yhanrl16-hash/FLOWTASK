/** The animation is visual only: it never changes authentication or retries requests. */
type Vector = [number, number, number];
type Sticker = { position: Vector; normal: Vector; u: Vector; v: Vector; color: string; tile: [number, number] | null };
type Move = { axis: number; layer: number; direction: number };
const faces: [number, number, string][] = [[0,1,'#ed4a37'],[0,-1,'#ff972c'],[1,1,'#fafafa'],[1,-1,'#ffdc36'],[2,1,'#62b44a'],[2,-1,'#229bc2']];
const moves: Move[] = [0,2,4,1,3,5,2,0,4,3,1,2].map((face, i) => ({ axis: faces[face][0], layer: faces[face][1], direction: i % 3 === 1 ? -1 : 1 }));
const TURN_MS = 300;
const CUBE_GAP = 0.025;
export const LOADING_CUBE_CYCLE_MS = 8500;
const ease = (value: number) => { const t = Math.max(0, Math.min(1, value)); return t*t*(3-2*t); };
function rotate(vector: Vector, axis: number, angle: number): Vector {
 const result = [...vector] as Vector, a = (axis+1)%3, b = (axis+2)%3;
 result[a] = vector[a]*Math.cos(angle)-vector[b]*Math.sin(angle);
 result[b] = vector[a]*Math.sin(angle)+vector[b]*Math.cos(angle);
 return result;
}
function createCube(): Sticker[] {
 const stickers: Sticker[] = [];
 for (const [axis, sign, color] of faces) {
  const uv = [0,1,2].filter(i => i !== axis);
  for (let a=-1;a<=1;a++) for (let b=-1;b<=1;b++) {
   const position:Vector=[0,0,0],normal:Vector=[0,0,0],u:Vector=[0,0,0],v:Vector=[0,0,0];
   position[axis]=sign;position[uv[0]]=a;position[uv[1]]=b;normal[axis]=sign;u[uv[0]]=1;v[uv[1]]=1;
   stickers.push({position,normal,u,v,color,tile:axis===2&&sign===1?[a+1,1-b]:null});
  }
 }
 return stickers;
}
function applyMove(cube: Sticker[], move: Move, inverse = false) {
 const angle = -move.layer*move.direction*(inverse?-1:1)*Math.PI/2;
 for (const sticker of cube) if (sticker.position[move.axis]===move.layer) {
  for (const key of ['position','normal','u','v'] as const) sticker[key] = rotate(sticker[key],move.axis,angle).map(Math.round) as Vector;
 }
}
/** Deterministic timeline repeats even when the application's pending request never settles. */
export function loadingCubePhase(elapsed: number) {
 const time = Math.max(0,elapsed)%LOADING_CUBE_CYCLE_MS;
 return {time, turns:Math.min(12,Math.max(0,(time-500)/TURN_MS)), front:ease((time-4200)/850), join:ease((time-5050)/650), clear:ease((time-5700)/650), name:ease((time-6250)/800), opacity:1-ease((time-8100)/400)};
}

export function startLoadingCube(canvas: HTMLCanvasElement, name: HTMLElement, fallback: HTMLElement): () => void {
 const context = canvas.getContext('2d');
 if (!context) { fallback.hidden=false; name.style.opacity='1'; name.style.transform='none'; return () => {}; }
 const ctx=context;
 let stopped=false, frame=0, started: number | null=null, imageReady=false;
 const image=new Image();
 const media=window.matchMedia('(prefers-reduced-motion: reduce)');
 const readyCube=createCube();
 for (const move of moves) applyMove(readyCube,move);
 function paint(now: number) {
  if (stopped) return;
  if (started===null) started=now;
  const phase=loadingCubePhase(media.matches?7350:now-started);
  const width=canvas.clientWidth||280, height=280, ratio=Math.min(window.devicePixelRatio||1,2);
  if(canvas.width!==Math.round(width*ratio)||canvas.height!==height*ratio){canvas.width=Math.round(width*ratio);canvas.height=height*ratio;}
  ctx.setTransform(ratio,0,0,ratio,0,0);ctx.clearRect(0,0,width,height);
  name.style.opacity=String(phase.name*phase.opacity);name.style.transform=`translateY(${18*(1-phase.name)}px)`;
  const scale=Math.min(58,(width-24)/4.6), size=2.97*scale;
  if (phase.clear<1 || !imageReady) {
   const cube=readyCube.map(s=>({...s}));
   const completed=Math.floor(phase.turns);
   for(let i=0;i<completed;i++)applyMove(cube,moves[11-i],true);
   const current=completed<12?moves[11-completed]:null;
   const angle=current?current.layer*current.direction*Math.PI/2*ease(phase.turns-completed):0;
   const camera=(v:Vector)=>rotate(rotate(v,1,-.65*(1-phase.front)),0,.52*(1-phase.front));
   const project=(v:Vector)=>{const perspective=6.5/(6.5-v[2]*.3);return [width/2+v[0]*scale*perspective,140-v[1]*scale*perspective];};
   const polygons=cube.flatMap(sticker=>{
    let normal=sticker.normal;
    const half=.5-CUBE_GAP*(1-phase.join);
    let corners=[[-1,-1],[1,-1],[1,1],[-1,1]].map(([a,b])=>sticker.position.map((x,i)=>x+normal[i]*.5+sticker.u[i]*a*half+sticker.v[i]*b*half) as Vector);
    if(current&&sticker.position[current.axis]===current.layer){corners=corners.map(p=>rotate(p,current.axis,angle));normal=rotate(normal,current.axis,angle);}
    normal=camera(normal);if(normal[2]<=0)return [];
    corners=corners.map(camera);
    return [{corners,tile:sticker.tile,color:sticker.color,depth:corners.reduce((sum,p)=>sum+p[2],0)/4,light:.74+.26*normal[2]}];
   });
   ctx.save();ctx.globalAlpha=phase.opacity*(imageReady?1-phase.clear:1);
   polygons.sort((a,b)=>a.depth-b.depth).forEach(poly=>{
    const points=poly.corners.map(project);
    ctx.beginPath();points.forEach((p,i)=>i?ctx.lineTo(p[0],p[1]):ctx.moveTo(p[0],p[1]));ctx.closePath();ctx.fillStyle=poly.tile&&imageReady?'#172033':poly.color;ctx.fill();
    if(poly.tile&&imageReady){ctx.save();ctx.clip();const origin=points[3],right=points[2],bottom=points[0];ctx.transform((right[0]-origin[0])/100,(right[1]-origin[1])/100,(bottom[0]-origin[0])/100,(bottom[1]-origin[1])/100,origin[0],origin[1]);const sw=image.naturalWidth/3,sh=image.naturalHeight/3;ctx.drawImage(image,poly.tile[0]*sw,poly.tile[1]*sh,sw,sh,0,0,100,100);ctx.restore();}
    ctx.fillStyle=`rgba(0,0,0,${1-poly.light})`;ctx.fill();
    if(phase.join<1){ctx.lineJoin='round';ctx.lineWidth=4*(1-phase.join);ctx.strokeStyle='#161c22';ctx.stroke();}
   });ctx.restore();
  }
  if(imageReady&&phase.clear>0){ctx.save();ctx.globalAlpha=phase.clear*phase.opacity;ctx.drawImage(image,width/2-size/2,140-size/2,size,size);ctx.restore();}
  if(!media.matches)frame=requestAnimationFrame(paint);
 }
 function restart(){cancelAnimationFrame(frame);started=null;frame=requestAnimationFrame(paint);}
 image.onload=()=>{if(stopped)return;imageReady=true;if(media.matches)restart();};
 // An unavailable logo never stops the cube's repeating timeline.
 image.onerror=()=>{imageReady=false;};
 image.src='/favicon.svg?v=dynamic-fold-1';
 media.addEventListener('change',restart);
 const observer=new ResizeObserver(()=>{if(media.matches)restart();});observer.observe(canvas);
 restart();
 return ()=>{stopped=true;cancelAnimationFrame(frame);observer.disconnect();media.removeEventListener('change',restart);image.onload=null;image.onerror=null;};
}
