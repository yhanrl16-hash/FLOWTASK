import {useEffect,useState} from 'react';
import {wallpaperSource,wallpaperWidth} from '../utils/wallpaperQuality';
const currentWidth=()=>typeof window==='undefined'?1920:wallpaperWidth(window.innerWidth,window.innerHeight,window.devicePixelRatio);
export function useWallpaperSource(source:string|undefined):string{
 const [width,setWidth]=useState(currentWidth);
 useEffect(()=>{
  const update=()=>setWidth(currentWidth());
  window.addEventListener('resize',update);
  update();
  return ()=>window.removeEventListener('resize',update);
 },[]);
 return wallpaperSource(source,width);
}
