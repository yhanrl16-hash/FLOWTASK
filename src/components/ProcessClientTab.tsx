import React from 'react';
import {Building2,MapPinned,UserRound,Pencil,IdCard,Layers3,House,Landmark} from 'lucide-react';
import type {ProcessTask} from '../types';
import {ProcessCustomFields} from './ProcessCustomFields';

type Props={task:ProcessTask;onOpenEdit?:(task:ProcessTask)=>void;onSaveCustomField?:(key:string,oldValue:string,newValue:string)=>boolean};
const display=(value:string|undefined)=>value?.trim()||'Não informado';
type Cell={title:string;value:string;style:string;icon:React.ComponentType<{className?:string}>};
export function ProcessClientTab({task,onOpenEdit,onSaveCustomField}:Props){
 const client:Cell[]=[
  {title:'Nome do titular',value:display(task.clientName),style:'border-sky-300 bg-sky-50 text-sky-950',icon:UserRound},
  {title:'ID do cliente',value:display(task.clientId),style:'border-indigo-300 bg-indigo-50 text-indigo-950',icon:IdCard}
 ];
 const property:Cell[]=[
  {title:'Empreendimento / Obra',value:display(task.enterprise),style:'border-violet-300 bg-violet-50 text-violet-950',icon:Building2},
  {title:'Loteamento',value:display(task.loteamento),style:'border-cyan-300 bg-cyan-50 text-cyan-950',icon:MapPinned},
  {title:'Quadra',value:display(task.quadra),style:'border-teal-300 bg-teal-50 text-teal-950',icon:Layers3},
  {title:'Lote',value:display(task.lote),style:'border-emerald-300 bg-emerald-50 text-emerald-950',icon:House},
  ...(task.sublote?.trim()?[{title:'Sublote / Etapa',value:task.sublote,style:'border-lime-300 bg-lime-50 text-lime-950',icon:Layers3}]:[]),
  {title:'SPE / Incorporadora',value:display(task.companySpe),style:'border-slate-300 bg-slate-100 text-slate-950',icon:Landmark}
 ];
 const cards=(entries:Cell[])=><div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-3">{entries.map(item=>{
  const Icon=item.icon;
  return <div key={item.title} className={'min-w-0 rounded-xl border p-3 shadow-sm '+item.style}>
   <div className="flex items-center justify-between gap-2">
    <div className="flex min-w-0 items-center gap-2 text-[11px] font-bold uppercase tracking-wide"><Icon className="h-4 w-4 shrink-0"/><span>{item.title}</span></div>
    {onOpenEdit&&<button type="button" onClick={()=>onOpenEdit(task)}
      aria-label={'Editar '+item.title} title={'Editar '+item.title}
      className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-md border border-current/25 bg-white/70 transition hover:bg-white focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2"
    ><Pencil className="h-3.5 w-3.5" aria-hidden="true"/></button>}
   </div>
   <strong className="mt-2 block break-words text-sm">{item.value}</strong>
  </div>;
 })}</div>;
 return <section className="space-y-5" aria-label="Cadastro do cliente e do imóvel">
  <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-sky-300 bg-gradient-to-r from-sky-950 to-indigo-950 p-4 text-white">
   <div><h3 className="text-base font-bold">Dados do cliente e da unidade</h3>
    <p className="mt-1 text-xs text-sky-100">Cadastro do titular, imóvel e incorporadora. Etapas, SLA, responsáveis operacionais e comentários ficam nas abas apropriadas.</p>
   </div>
  </div>
  <div className="space-y-2"><h4 className="text-xs font-bold uppercase tracking-wide text-sky-800">Identificação do titular</h4>{cards(client)}</div>
  <div className="space-y-2"><h4 className="text-xs font-bold uppercase tracking-wide text-violet-800">Localização e vínculo do imóvel</h4>{cards(property)}</div>
  {task.customFields&&Object.keys(task.customFields).length>0&&<details className="rounded-xl border border-slate-300 bg-white p-3">
   <summary className="cursor-pointer text-xs font-bold text-slate-800">Outros campos de cadastro ({Object.keys(task.customFields).length})</summary>
   <div className="mt-3"><ProcessCustomFields fields={task.customFields} labels={task.customFieldLabels} processType={task.processType} onSaveField={onSaveCustomField} onOpenEdit={onOpenEdit?()=>onOpenEdit(task):undefined}/></div>
  </details>}
 </section>;
}
