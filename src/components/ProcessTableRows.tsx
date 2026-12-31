import React,{useEffect,useMemo,useRef,useState} from 'react';
import {flushSync} from 'react-dom';
import type {ProcessTask} from '../types';

export function rowOffsets(tasks:readonly {id:string}[],sizes:Map<string,number>){
  const offsets=[0];
  for(const task of tasks)offsets.push(offsets[offsets.length-1]+(sizes.get(task.id)??80));
  return offsets;
}

export function windowBounds(offsets:number[],top:number,height:number){
  const count=offsets.length-1;
  function locate(y:number){
    let lo=0,hi=count;
    while(lo<hi){
      const mid=(lo+hi)>>>1;
      if(offsets[mid+1]<=y)lo=mid+1;
      else hi=mid;
    }
    return lo;
  }
  return {start:Math.max(0,locate(top)-8),end:Math.min(count,locate(top+height)+9)};
}

type Props={tasks:ProcessTask[];columns:number;enabled:boolean;body:React.RefObject<HTMLTableSectionElement|null>;
  children:(task:ProcessTask,index:number)=>React.ReactNode};

// Keep the entire filtered array for bulk operations. Only the table is windowed.
export function ProcessTableRows({tasks,columns,enabled,body,children}:Props){
  const [print,setPrint]=useState(false);
  const [viewport,setViewport]=useState({top:0,height:800});
  const [revision,resize]=useState(0);
  const sizes=useRef(new Map<string,number>());
  const active=enabled&&tasks.length>100&&!print&&typeof ResizeObserver!=='undefined';
  useEffect(()=>{
    if(sizes.current.size<=tasks.length+100)return;
    const ids=new Set(tasks.map(task=>task.id));
    for(const id of sizes.current.keys())if(!ids.has(id))sizes.current.delete(id);
  },[tasks]);
  const offsets=useMemo(()=>active?rowOffsets(tasks,sizes.current):[],[tasks,active,revision]);
  const {start,end}=active?windowBounds(offsets,viewport.top,viewport.height):{start:0,end:tasks.length};
  useEffect(()=>{
    if(!enabled||tasks.length<=100)return;
    const before=()=>flushSync(()=>setPrint(true));
    const after=()=>setPrint(false);
    window.addEventListener('beforeprint',before);
    window.addEventListener('afterprint',after);
    return ()=>{window.removeEventListener('beforeprint',before);window.removeEventListener('afterprint',after);};
  },[enabled,tasks.length]);
  useEffect(()=>{
    const region=body.current?.closest<HTMLElement>('[role="region"]');
    if(!active||!region)return;
    let frame=0;
    const read=()=>{
      frame=0;
      const top=region.scrollTop,height=region.clientHeight||800;
      setViewport(old=>old.height===height&&Math.abs(top-old.top)<64?old:{top,height});
    };
    const queue=()=>{if(!frame)frame=requestAnimationFrame(read);};
    const observer=new ResizeObserver(queue);
    observer.observe(region);
    region.addEventListener('scroll',queue,{passive:true});
    read();
    return ()=>{observer.disconnect();region.removeEventListener('scroll',queue);cancelAnimationFrame(frame);};
  },[active,body]);
  useEffect(()=>{
    if(!active||!body.current)return;
    const observer=new ResizeObserver(entries=>{
      let changed=false;
      for(const {target} of entries){
        const row=target as HTMLTableRowElement;
        const id=row.dataset.processRow;
        const height=row.offsetHeight;
        if(id&&height&&sizes.current.get(id)!==height){
          sizes.current.set(id,height);
          changed=true;
        }
      }
      if(changed)resize(v=>v+1);
    });
    for(const row of Array.from(body.current.rows))if(row.dataset.processRow)observer.observe(row);
    return ()=>observer.disconnect();
  },[active,body,start,end,tasks]);
  const spacer=(height:number)=><tr aria-hidden="true" style={{height}}><td style={{height,padding:0,border:0}} colSpan={columns}/></tr>;
  return <>
    {start>0&&spacer(offsets[start])}
    {tasks.slice(start,end).map((task,i)=>children(task,start+i))}
    {end<tasks.length&&spacer(offsets[tasks.length]-offsets[end])}
  </>;
}
