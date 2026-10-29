import React,{useEffect,useState} from 'react';
import {BRAND_IMAGE_CHANGED,BRAND_IMAGE_KEY,readBrandImage} from '../utils/brandImage';

type Props={size?:'sm'|'lg';animated?:boolean;className?:string};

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
   :<img src="/favicon.svg?v=dynamic-fold-1" alt="" draggable={false} className={`flowtask-brand-fold block object-contain ${size==='lg'?'h-10 w-10':'h-9 w-9'}`}/>}
 </span>;
}
