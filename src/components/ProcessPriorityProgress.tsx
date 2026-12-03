import React from 'react';
import {priorityProgress,type ProcessPriorityResult} from '../utils/processPriority';
const bands=[{label:'Baixa',color:'#22c55e'},{label:'Normal',color:'#eab308'},{label:'Alta',color:'#f97316'},{label:'Urgente',color:'#ef4444'}];
const labels={baixa:'Baixa',normal:'Normal',alta:'Alta',urgente:'Urgente'};
export function ProcessPriorityProgress({result,now}:{result:ProcessPriorityResult;now:Date}){
 const progress=priorityProgress(result,now);
 const tooltipId=React.useId();
 const [showTooltip,setShowTooltip]=React.useState(false);
 const minutes=progress.daysToNext===null?null:Math.ceil(progress.daysToNext*1440);
 const countdown=minutes===null?'':minutes>=1440?`${Math.floor(minutes/1440)}d ${Math.floor(minutes%1440/60)}h`:minutes>=60?`${Math.floor(minutes/60)}h ${minutes%60}min`:`${minutes}min`;
 const caption=result.overridden?'Prioridade manual — transição automática não aplicada':progress.position===null?'Sem contagem de transição disponível':progress.next&&progress.daysToNext!==null?`Faltam ${countdown} para ${labels[progress.next]}`:'Prioridade no nível máximo';
 const marker=progress.position===null?null:Math.max(1,Math.min(99,progress.position));
 return <span data-testid="sla-priority-progress" className="ft-sla-priority-progress inline-flex min-w-0 flex-1 flex-col gap-0.5 align-middle normal-case tracking-normal">
  <span className="flex flex-wrap items-center justify-between gap-x-2 text-[10px] font-semibold"><span className="font-bold">{labels[result.level]}</span><span className="ml-auto tabular-nums">{caption}</span></span>
  <span className="relative block h-2.5 rounded-full cursor-help focus-visible:outline focus-visible:outline-2 focus-visible:outline-sky-400" role="img" tabIndex={0} aria-label={`Prioridade ${labels[result.level]}. ${caption}`} aria-describedby={tooltipId} onMouseEnter={()=>setShowTooltip(true)} onMouseLeave={()=>setShowTooltip(false)} onFocus={()=>setShowTooltip(true)} onBlur={()=>setShowTooltip(false)} onClick={event=>{event.preventDefault();event.stopPropagation();setShowTooltip(value=>!value);}} onKeyDown={event=>{if(event.key==='Escape'){setShowTooltip(false);event.stopPropagation();}else if(event.key==='Enter'||event.key===' '){event.preventDefault();event.stopPropagation();setShowTooltip(value=>!value);}}}>
   <span className="flex h-full overflow-hidden rounded-full">{bands.map(b=><span key={b.label} className="flex-1" style={{backgroundColor:b.color}}/>)}</span>
   {marker!==null&&<span aria-hidden="true" className="absolute top-1/2 h-4 w-2 -translate-x-1/2 -translate-y-1/2 rounded-sm border-2 border-slate-900 bg-white shadow" style={{left:marker+'%'}}/>}
   <span id={tooltipId} role="tooltip" className={showTooltip?"ft-sla-priority-tooltip":"sr-only"}>Critério: {result.reason}. {caption}.</span>
  </span>
  <span className="grid grid-cols-4 text-center text-[10px] font-semibold">{bands.map(b=><span key={b.label}>{b.label}</span>)}</span>
 </span>;
}
