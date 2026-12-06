// Decorative stylized continental outlines, not a geographic data source.
type Geo=readonly [number,number];
type P=readonly [number,number,number];
const land:readonly (readonly Geo[])[]=[
 [[-168,66],[-145,72],[-125,71],[-100,77],[-73,71],[-55,53],[-64,43],[-83,24],[-98,18],[-113,32],[-123,48],[-146,57]],
 [[-82,12],[-63,11],[-48,-1],[-35,-7],[-43,-24],[-54,-38],[-68,-55],[-75,-40],[-80,-14]],
 [[-72,60],[-50,60],[-18,75],[-30,83],[-55,82]],
 [[-17,36],[5,37],[32,31],[43,12],[51,11],[42,-17],[31,-34],[18,-35],[5,-16],[-10,2],[-17,15]],
 [[-11,37],[-10,58],[10,72],[45,70],[58,58],[50,42],[30,36],[15,37],[5,44]],
 [[30,71],[70,77],[115,74],[179,66],[179,49],[145,43],[139,34],[121,22],[106,7],[97,20],[81,8],[68,24],[51,30],[37,43]],
 [[113,-22],[125,-13],[144,-12],[153,-27],[145,-39],[119,-35],[113,-30]],[[47,-13],[50,-15],[47,-26],[44,-22]],
 [[166,-34],[179,-38],[174,-47],[166,-44]],[[95,5],[104,1],[115,-7],[141,-9],[135,-3],[120,6],[109,8]]
];
function inside(x:number,y:number,p:readonly Geo[]){let hit=false;for(let i=0,j=p.length-1;i<p.length;j=i++){const [a,b]=p[i],[c,d]=p[j];if((b>y)!==(d>y)&&x<(c-a)*(y-b)/(d-b)+a)hit=!hit;}return hit;}
export function spherePoint(lon:number,lat:number):P{const a=lon*Math.PI/180,b=lat*Math.PI/180;return [Math.cos(b)*Math.sin(a),Math.sin(b),Math.cos(b)*Math.cos(a)];}
export const dots:P[]=[];
for(let lat=-58;lat<=82;lat+=2.5)for(let lon=-180;lon<180;lon+=2.5/Math.max(.35,Math.cos(lat*Math.PI/180)))if(land.some(p=>inside(lon,lat,p)))dots.push(spherePoint(lon,lat));
export const grid:P[][]=[...Array.from({length:11},(_,i)=>Array.from({length:73},(_,j)=>spherePoint(j*5,-75+i*15))),...Array.from({length:24},(_,i)=>Array.from({length:37},(_,j)=>spherePoint(i*15,-90+j*5)))];
export const hubs=[[-74,41],[-122,37],[-47,-15],[-58,-34],[-99,19],[-1,51],[15,49],[30,-26],[55,25],[77,20],[104,1],[139,36],[151,-33]].map(([lon,lat])=>spherePoint(lon,lat));
export const links=[[0,1],[0,4],[0,5],[0,2],[2,3],[2,7],[4,2],[5,6],[6,7],[6,8],[8,9],[9,10],[10,11],[10,12],[11,12]];
export function project(p:P,angle:number){const [x,y,z]=p,cs=Math.cos(angle),sn=Math.sin(angle),xx=x*cs+z*sn,zz=-x*sn+z*cs;return {x:256+xx*170,y:208-(y*.9916-zz*.1296)*170,z:y*.1296+zz*.9916};}
export const phase=(ms:number)=>Math.PI*2*((Math.max(0,ms)%10000)/10000);
