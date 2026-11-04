/** The animation is visual only: it never changes authentication or retries requests. */
type Vector = [number, number, number];
type Sticker = { position: Vector; normal: Vector; u: Vector; v: Vector; color: string };
type Move = { axis: number; layer: number; direction: number };
const faces: [number, number, string][] = [[0,1,'#ed4a37'],[0,-1,'#ff972c'],[1,1,'#fafafa'],[1,-1,'#ffdc36'],[2,1,'#62b44a'],[2,-1,'#229bc2']];
const moves: Move[] = [0,2,4,1,3,5,2,0,4,3,1,2].map((face, i) => ({ axis: faces[face][0], layer: faces[face][1], direction: i % 3 === 1 ? -1 : 1 }));
const TURN_MS = 300;
const CUBE_GAP = 0.025;
/** Cubo 25% menor nas duas utilizações de FlowtaskLoading (carregamento e barra lateral). */
export const LOADING_CUBE_VISUAL_SCALE = 0.75;
export const LOADING_CUBE_CYCLE_MS = moves.length * TURN_MS;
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
   stickers.push({position,normal,u,v,color});
  }
 }
 return stickers;
}
function applyMove(cube: Sticker[], move: Move) {
 const angle = -move.layer*move.direction*Math.PI/2;
 for (const sticker of cube) if (sticker.position[move.axis]===move.layer) {
  for (const key of ['position','normal','u','v'] as const) sticker[key] = rotate(sticker[key],move.axis,angle).map(Math.round) as Vector;
 }
}
/** Advance continuously; never reverse the scramble to reveal a logo. */
export function loadingCubePhase(elapsed: number) {
 const time = Math.max(0, elapsed);
 return {time, turns:time / TURN_MS, name:ease(time / 800), opacity:1};
}

export function startLoadingCube(canvas: HTMLCanvasElement, name: HTMLElement, fallback: HTMLElement): () => void {
 const context = canvas.getContext('2d');
 if (!context) { fallback.hidden=false; name.style.opacity='1'; name.style.transform='none'; return () => {}; }
 const ctx=context;
 let stopped=false, frame=0, started: number | null=null;
 const media=window.matchMedia('(prefers-reduced-motion: reduce)');
 const readyCube=createCube();
 for (const move of moves) applyMove(readyCube,move);
 let completedTurns=0;
 function paint(now: number) {
  if (stopped) return;
  if (started===null) started=now;
  const phase=loadingCubePhase(media.matches?0:now-started);
  const width=canvas.clientWidth||280, height=280, ratio=Math.min(window.devicePixelRatio||1,2);
  if(canvas.width!==Math.round(width*ratio)||canvas.height!==height*ratio){canvas.width=Math.round(width*ratio);canvas.height=height*ratio;}
  ctx.setTransform(ratio,0,0,ratio,0,0);ctx.clearRect(0,0,width,height);
  name.style.opacity=String(media.matches?1:phase.name);name.style.transform=`translateY(${media.matches?0:18*(1-phase.name)}px)`;
  const scale=Math.min(58,(width-24)/4.6)*LOADING_CUBE_VISUAL_SCALE;
   const completed=Math.floor(phase.turns);
   // Keep the previous cube state across sequence boundaries: no snap or fade.
   while(completedTurns<completed) {
    applyMove(readyCube,moves[completedTurns % moves.length]);
    completedTurns++;
   }
   const cube=readyCube;
   const current=moves[completed % moves.length];
   const angle=-current.layer*current.direction*Math.PI/2*ease(phase.turns-completed);
   const camera=(v:Vector)=>rotate(rotate(v,1,-.65),0,.52);
   const project=(v:Vector)=>{const perspective=6.5/(6.5-v[2]*.3);return [width/2+v[0]*scale*perspective,140-v[1]*scale*perspective];};
   const polygons=cube.flatMap(sticker=>{
    let normal=sticker.normal;
    const half=.5-CUBE_GAP;
    let corners=[[-1,-1],[1,-1],[1,1],[-1,1]].map(([a,b])=>sticker.position.map((x,i)=>x+normal[i]*.5+sticker.u[i]*a*half+sticker.v[i]*b*half) as Vector);
    if(current&&sticker.position[current.axis]===current.layer){corners=corners.map(p=>rotate(p,current.axis,angle));normal=rotate(normal,current.axis,angle);}
    normal=camera(normal);if(normal[2]<=0)return [];
    corners=corners.map(camera);
    return [{corners,color:sticker.color,depth:corners.reduce((sum,p)=>sum+p[2],0)/4,light:.74+.26*normal[2]}];
   });
   ctx.save();ctx.globalAlpha=1;
   polygons.sort((a,b)=>a.depth-b.depth).forEach(poly=>{
    const points=poly.corners.map(project);
    ctx.beginPath();points.forEach((p,i)=>i?ctx.lineTo(p[0],p[1]):ctx.moveTo(p[0],p[1]));ctx.closePath();ctx.fillStyle=poly.color;ctx.fill();
    ctx.fillStyle=`rgba(0,0,0,${1-poly.light})`;ctx.fill();
    ctx.lineJoin='round';ctx.lineWidth=4;ctx.strokeStyle='#161c22';ctx.stroke();
   });ctx.restore();
  if(!media.matches)frame=requestAnimationFrame(paint);
 }
 function restart(){
  cancelAnimationFrame(frame);started=null;completedTurns=0;
  readyCube.splice(0,readyCube.length,...createCube());
  for(const move of moves)applyMove(readyCube,move);
  frame=requestAnimationFrame(paint);
 }
 media.addEventListener('change',restart);
 const observer=new ResizeObserver(()=>{if(media.matches)restart();});observer.observe(canvas);
 restart();
 return ()=>{stopped=true;cancelAnimationFrame(frame);observer.disconnect();media.removeEventListener('change',restart);};
}
