export const ORIGINAL_GLOBE_RGB=[34,197,94] as const;
export type GlobeRGB=readonly [number,number,number];
/** Remap brightness to selected RGB while preserving alpha and black. */
export function globeTintMatrix(rgb:GlobeRGB):string{
 const weights=[.15,.75,.10];
 return [...rgb.flatMap(v=>[...weights.map(w=>w*Math.max(0,Math.min(255,Number.isFinite(v)?v:0))/255),0,0]),0,0,0,1,0].join(' ');
}
export function isOriginalGlobeRGB(rgb:GlobeRGB):boolean{return rgb.every((v,i)=>v===ORIGINAL_GLOBE_RGB[i]);}
