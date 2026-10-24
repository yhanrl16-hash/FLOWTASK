import React,{useEffect,useState} from 'react';
import {BRAND_IMAGE_CHANGED,BRAND_IMAGE_KEY,readBrandImage} from '../utils/brandImage';

type Props={size?:'sm'|'lg';animated?:boolean;className?:string};
const tileSizes={sm:'h-2.5 w-2.5 rounded-[3px]',lg:'h-3 w-3 rounded-[4px]'};

/** Same branding and animation on login and authenticated sidebar. */
export function FlowtaskBrandMark({size='sm',animated=true,className=''}:Props){
 const [logo,setLogo]=useState<string|null>(()=>readBrandImage());
 useEffect(()=>{
  const update=()=>setLogo(readBrandImage());
  const onStorage=(event:StorageEvent)=>{if(event.key===BRAND_IMAGE_KEY)update();};
  window.addEventListener(BRAND_IMAGE_CHANGED,update);
  window.addEventListener('storage',onStorage);
  return ()=>{window.removeEventListener(BRAND_IMAGE_CHANGED,update);window.removeEventListener('storage',onStorage);};
 },[]);
 return <span aria-hidden="true" className={`flowtask-brand-mark inline-flex shrink-0 items-center justify-center ${animated?'flowtask-brand-animated':''} ${size==='lg'?'min-h-10 min-w-10':'min-h-9 min-w-9'} ${className}`}>
  {logo?<img src={logo} alt="" draggable={false} className={`flowtask-brand-uploaded block object-contain ${size==='lg'?'h-10 w-10':'h-9 w-9'}`}/>
   :<span className="grid grid-cols-2 gap-1">{Array.from({length:6},(_,i)=><span key={i} className={`flowtask-brand-tile block -skew-x-12 bg-[#3487ff] ${tileSizes[size]}`} style={{animationDelay:`${i*.18}s`}}/>)}</span>}
 </span>;
}
