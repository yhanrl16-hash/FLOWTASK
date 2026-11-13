import React from 'react';
import type {NavView} from './Sidebar';
import type {ParameterSection} from './ConfigurationParametersView';
import type {SimulationTab} from '../utils/simulationNavigation';
import {resolveNavigationHeading} from '../utils/navigationHeader';

export function NavigationPageHeader({view,dashboardTab,calendarTab,simulationTab,settingsTab,parameterSection}:{
 view:NavView;
 dashboardTab?:'overview'|'reports';
 calendarTab:'calendar'|'notes';
 simulationTab:SimulationTab;
 settingsTab:string;
 parameterSection:ParameterSection;
}){
 const heading=resolveNavigationHeading(view,{dashboardTab,calendarTab,simulationTab,settingsTab,parameterSection});
 return <header className="ft-page-location-header mb-5 rounded-xl border border-cyan-400/60 bg-slate-950/95 px-4 py-3 shadow-lg sm:px-5"
   aria-label="Localização atual no FLOWTASK">
   <nav aria-label="Caminho de navegação" className="mb-1.5 flex flex-wrap items-center gap-2 text-xs font-semibold text-cyan-200">
     <span>FLOWTASK</span>
     <span aria-hidden="true">›</span>
     <span>{heading.section}</span>
     {heading.title!==heading.section&&<><span aria-hidden="true">›</span><span aria-current="page" className="text-white">{heading.title}</span></>}
   </nav>
   <h1 className="break-words text-lg font-extrabold leading-tight text-white sm:text-xl">{heading.title}</h1>
   <p className="mt-1 text-xs leading-relaxed text-slate-200 sm:text-sm">{heading.description}</p>
 </header>;
}
