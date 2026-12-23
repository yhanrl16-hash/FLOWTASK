import type {MunicipalPaymentDraft} from '../utils/municipalPaymentSave';
import React from 'react';
import type {FlowTaxDraft,FlowTaxComposition} from '../utils/flowTaxComposition';
import type {ProcessTask,InstallmentMaintenanceData} from '../types';
import {CommentGeneratorView} from './CommentGeneratorView';
import {InstallmentMaintenanceView} from './InstallmentMaintenanceView';
import {TaxResponsibilitySimulation} from './TaxResponsibilitySimulation';
import {RealTimeSimulatorView} from './RealTimeSimulatorView';
import {SIMULATION_TABS} from '../utils/simulationNavigation';
import type {SimulationTab} from '../utils/simulationNavigation';
import type {CommentOrigin} from '../utils/commentProcessBindings';
import type {SimulationNewItem} from '../utils/simulationValueSources';

type Props={onSaveFlowTax?:(task:ProcessTask,draft:FlowTaxDraft,signature:string)=>Promise<FlowTaxComposition|null>;baseReady?:boolean;onSaveMunicipalPaymentTexts?:(taskId:string,entries:ReadonlyArray<{model:string;content:string}>,draft:MunicipalPaymentDraft)=>Promise<boolean>;tasks:ProcessTask[];userId:string;isAdmin?:boolean;tab:SimulationTab;onTabChange:(tab:SimulationTab)=>void;onSaveInstallments?:(id:string,data:InstallmentMaintenanceData)=>boolean|void;onSaveGeneratedComment?:(taskId:string,model:string,content:string)=>boolean;onSaveAllGeneratedComments?:(taskId:string,entries:ReadonlyArray<{model:string;content:string}>)=>boolean;onNavigateToProcess?:(task:ProcessTask,tab:CommentOrigin|'maintenance')=>void;onSaveFinancialSourceValue?:(id:string,sourceId:string,amount:number,expectedAmount:number)=>boolean;onAddFinancialSourceItem?:(id:string,item:SimulationNewItem)=>boolean};
export function SimulationView({tasks,userId,isAdmin=false,baseReady,tab,onTabChange,onSaveInstallments,onSaveGeneratedComment,onSaveAllGeneratedComments,onSaveMunicipalPaymentTexts,onNavigateToProcess,onSaveFinancialSourceValue,onAddFinancialSourceItem,onSaveFlowTax}:Props){
 const keydown=(event:React.KeyboardEvent<HTMLButtonElement>,index:number)=>{
  let next=index;
  if(event.key==='ArrowRight')next=(index+1)%SIMULATION_TABS.length;
  else if(event.key==='ArrowLeft')next=(index+SIMULATION_TABS.length-1)%SIMULATION_TABS.length;
  else if(event.key==='Home')next=0;else if(event.key==='End')next=SIMULATION_TABS.length-1;else return;
  event.preventDefault();onTabChange(SIMULATION_TABS[next].id);document.getElementById('simulation-tab-'+SIMULATION_TABS[next].id)?.focus();
 };
 return <div className="space-y-4 pb-8">
  <header className="rounded-xl border border-blue-200 bg-white p-5"><h1 className="text-2xl font-extrabold text-blue-950">Simulação</h1><p className="mt-1 text-sm text-slate-600">Gere comentários, organize parcelas e teste os cálculos em um só lugar.</p></header>
  <div role="tablist" aria-label="Ferramentas de simulação" className="ft-nexus-nav ft-simulation-nav flex flex-wrap gap-2 rounded-xl border border-slate-200 bg-white p-2">{SIMULATION_TABS.map((item,index)=><button key={item.id} id={'simulation-tab-'+item.id} type="button" role="tab" data-simulation-tab={item.id} aria-selected={tab===item.id} aria-controls={'simulation-panel-'+item.id} tabIndex={tab===item.id?0:-1} onKeyDown={event=>keydown(event,index)} onClick={()=>onTabChange(item.id)} className={'ft-navigation-tab rounded-lg px-4 py-2 text-sm font-semibold focus-visible:ring-2 focus-visible:ring-blue-500 '+(tab===item.id?'bg-indigo-700 text-white':'text-slate-700 hover:bg-slate-100')}>{item.label}</button>)}</div>
  {/* Permanecem montados para preservar os campos ao alternar ferramentas. */}
  <section role="tabpanel" id="simulation-panel-comments" aria-labelledby="simulation-tab-comments" hidden={tab!=='comments'}><CommentGeneratorView baseReady={baseReady} onSaveMunicipalPaymentTexts={onSaveMunicipalPaymentTexts} tasks={tasks} userId={userId} isAdmin={isAdmin} onSaveGeneratedComment={onSaveGeneratedComment} onSaveAllGeneratedComments={onSaveAllGeneratedComments} onSaveInstallments={onSaveInstallments} onNavigateToProcess={onNavigateToProcess} onSaveFinancialSourceValue={onSaveFinancialSourceValue} onAddFinancialSourceItem={onAddFinancialSourceItem}/></section>
  <section role="tabpanel" id="simulation-panel-installments" aria-labelledby="simulation-tab-installments" hidden={tab!=='installments'}><InstallmentMaintenanceView tasks={tasks} onSave={onSaveInstallments}/></section>
  <section role="tabpanel" id="simulation-panel-realtime" aria-labelledby="simulation-tab-realtime" hidden={tab!=='realtime'}><RealTimeSimulatorView key={userId} userId={userId}/></section>
  <section role="tabpanel" id="simulation-panel-taxes" aria-labelledby="simulation-tab-taxes" hidden={tab!=='taxes'}><TaxResponsibilitySimulation onSave={onSaveFlowTax} tasks={tasks} userId={userId} baseReady={baseReady}/></section>
 </div>;
}
