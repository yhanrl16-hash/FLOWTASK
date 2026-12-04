import React, {useEffect,useRef,useState} from 'react';
import {Settings2} from 'lucide-react';
import {WindowGlobe} from './holograms/WindowGlobe';
import type {NavView} from './Sidebar';
import {PARAMETER_SECTIONS,visibleParameterSections,type ParameterSection} from './ConfigurationParametersView';
import type {SimulationTab} from '../utils/simulationNavigation';
import {resolveNavigationHeading} from '../utils/navigationHeader';
import {contextualSettingsForView} from '../utils/contextualSettings';

export function NavigationPageHeader({view,dashboardTab,processTab,overdueTab,calendarTab,simulationTab,settingsTab,parameterSection,isAdmin=false,onNavigateHome,onOpenSettings,onOpenDashboardSettings,onOpenCalendarSettings,onOpenArchiveSettings}:{ 
 view:NavView;
 dashboardTab?:'overview'|'reports'|'intelligence'|'automation';
 processTab?:'list'|'queue';
 overdueTab?:'list'|'risk';
 calendarTab:'calendar'|'notes';
 simulationTab:SimulationTab;
 settingsTab:string;
 parameterSection:ParameterSection;
 isAdmin?:boolean;
 onNavigateHome?:()=>void;
 onOpenSettings?:(section:ParameterSection)=>void;
 onOpenDashboardSettings?:()=>void;
 onOpenCalendarSettings?:()=>void;
 onOpenArchiveSettings?:()=>void;
}){
 const heading=resolveNavigationHeading(view,{dashboardTab,processTab,overdueTab,calendarTab,simulationTab,settingsTab,parameterSection});
 const [open,setOpen]=useState(false);
 const calendarSettings=view==='calendar'&&calendarTab==='calendar'&&Boolean(onOpenCalendarSettings);
 const menuRef=useRef<HTMLDivElement>(null);
 const available=new Set(visibleParameterSections(isAdmin).map(s=>s.id));
 const sections=contextualSettingsForView(view,{dashboardTab,calendarTab})
   .filter(id=>available.has(id))
   .map(id=>PARAMETER_SECTIONS.find(s=>s.id===id)!);
 useEffect(()=>{setOpen(false);},[view,dashboardTab,calendarTab]);
 useEffect(()=>{
  if(!open)return;
  const close=(event:MouseEvent)=>{
   if(menuRef.current&&!menuRef.current.contains(event.target as Node))setOpen(false);
  };
  const escape=(event:KeyboardEvent)=>{if(event.key==='Escape')setOpen(false);};
  document.addEventListener('pointerdown',close);
  document.addEventListener('keydown',escape);
  return()=>{document.removeEventListener('pointerdown',close);document.removeEventListener('keydown',escape);};
 },[open]);
 return <header className="ft-page-location-header relative z-20 mb-5 rounded-xl border border-cyan-400/60 bg-slate-950/95 px-4 py-3 shadow-lg sm:px-5"
   aria-label="Localização atual no FLOWTASK">
   <div className="flex items-start justify-between gap-3">
    <div className="min-w-0">
     <nav aria-label="Caminho de navegação" className="mb-1.5 flex flex-wrap items-center gap-2 text-xs font-semibold text-cyan-200">
      <button type="button" onClick={onNavigateHome} disabled={!onNavigateHome} className="font-bold hover:underline">FLOWTASK</button>
      <span aria-hidden="true">›</span>
      <span>{heading.section}</span>
      {heading.parent&&heading.parent!==heading.title&&<><span aria-hidden="true">›</span><span>{heading.parent}</span></>}
      {heading.title!==heading.section&&<><span aria-hidden="true">›</span><span aria-current="page" className="text-white">{heading.title}</span></>}
     </nav>
     <h1 className="break-words text-lg font-extrabold leading-tight text-white sm:text-xl">{heading.title}</h1>
     <p className="mt-1 text-xs leading-relaxed text-slate-200 sm:text-sm">{heading.description}</p>
    </div>
    <div className="flex shrink-0 items-center gap-2 sm:gap-3">
     {view!=='dashboard'&&<WindowGlobe/>}
    {((onOpenSettings&&sections.length>0)||calendarSettings||(view==='archive'&&onOpenArchiveSettings))&&
     <div ref={menuRef} className="relative shrink-0">
      <button type="button" aria-label={`Configurações da aba ${heading.title}`} title="Configurações desta aba"
       aria-haspopup="menu" aria-expanded={open} aria-controls="ft-contextual-settings-menu"
       onClick={()=>setOpen(value=>!value)}
       className="inline-flex min-h-10 min-w-10 items-center justify-center rounded-lg border border-cyan-300/50 bg-slate-900/80 text-cyan-100 transition hover:bg-slate-800 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-cyan-300">
       <Settings2 className="h-5 w-5" aria-hidden="true"/>
      </button>
      {open&&<div id="ft-contextual-settings-menu" role="menu" aria-label={`Configurações relacionadas a ${heading.title}`}
       className="absolute right-0 top-full z-50 mt-2 max-h-[65vh] w-[min(20rem,calc(100vw-3rem))] overflow-y-auto rounded-xl border border-cyan-400/40 bg-slate-950 p-2 text-slate-100 shadow-2xl">
       <p className="px-3 py-2 text-xs text-slate-300">Configurações desta aba</p>
       {view==='dashboard'&&isAdmin&&onOpenDashboardSettings&&
        <button type="button" role="menuitem"
         onClick={()=>{setOpen(false);onOpenDashboardSettings();}}
         className="block w-full rounded-lg px-3 py-2.5 text-left hover:bg-slate-800 focus-visible:outline focus-visible:outline-2 focus-visible:outline-cyan-300">
         <span className="block text-sm font-semibold text-cyan-100">Organização da Dashboard</span>
         <span className="mt-1 block text-xs leading-relaxed text-slate-300">Exibir ou ocultar os ícones de movimentação das janelas.</span>
        </button>}
       {view==='archive'&&onOpenArchiveSettings&&<button type="button" role="menuitem" onClick={()=>{setOpen(false);onOpenArchiveSettings();}} className="block w-full rounded-lg px-3 py-2.5 text-left hover:bg-slate-800 focus-visible:outline focus-visible:outline-2 focus-visible:outline-cyan-300"><span className="block text-sm font-semibold text-cyan-100">Organização da Central de Arquivo</span><span className="mt-1 block text-xs leading-relaxed text-slate-300">Empilhar funcionalidades sem alterar a visualização dos processos.</span></button>}
       {calendarSettings&&<button type="button" role="menuitem" onClick={()=>{setOpen(false);onOpenCalendarSettings?.();}} className="block w-full rounded-lg px-3 py-2.5 text-left hover:bg-slate-800"><span className="block text-sm font-semibold text-cyan-100">Google Calendar e expediente SLA</span><span className="mt-1 block text-xs text-slate-300">Conexão, sincronização, dias e horários de trabalho.</span></button>}
       {onOpenSettings&&sections.map(section=><button key={section.id} type="button" role="menuitem"
        onClick={()=>{setOpen(false);onOpenSettings(section.id);}}
        className="block w-full rounded-lg px-3 py-2.5 text-left hover:bg-slate-800 focus-visible:outline focus-visible:outline-2 focus-visible:outline-cyan-300">
        <span className="block text-sm font-semibold text-cyan-100">{section.title}</span>
        <span className="mt-1 block text-xs leading-relaxed text-slate-300">{section.description}</span>
       </button>)}
      </div>}
     </div>}
    </div>
   </div>
 </header>;
}
